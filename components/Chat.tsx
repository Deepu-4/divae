"use client";
import MessageText from "./MessageText";
import { stripMarkdown } from "@/lib/markdown";
import { IconChatDots, IconChecklist, IconCup, IconLotus, IconMic, IconSend, IconStop } from "./icons";
import { useCallback, useEffect, useRef, useState } from "react";
import {
  createChat,
  endChat,
  fetchMessages,
  getChat,
  insertUserMessage,
  requestReply,
} from "@/lib/api";
import { track } from "@/lib/analytics";
import { LANGUAGES, MAX_MESSAGE_CHARS, REPLY_DEBOUNCE_MS, TYPING_IDLE_MS, UUID_RE } from "@/lib/config";
import { makeTitle } from "@/lib/messages";
import { pickVoice } from "@/lib/voice";
import type { Chat as ChatT, ChatMode, Message } from "@/lib/types";
import type { AppCtx } from "./ctx";
import FeedbackModal from "./Feedback";
import { Notice, SafetyCard, Spinner } from "./ui";

/* ---- minimal typing for the browser's speech recognition ---- */
interface SpeechResultLike {
  isFinal: boolean;
  0: { transcript: string };
}
interface SpeechEventLike {
  resultIndex: number;
  results: ArrayLike<SpeechResultLike>;
}
interface RecognitionLike {
  continuous: boolean;
  interimResults: boolean;
  lang: string;
  onresult: ((e: SpeechEventLike) => void) | null;
  onerror: ((e: { error: string }) => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
  abort: () => void;
}
type RecognitionCtor = new () => RecognitionLike;

function getRecognitionCtor(): RecognitionCtor | null {
  if (typeof window === "undefined") return null;
  const w = window as unknown as { SpeechRecognition?: RecognitionCtor; webkitSpeechRecognition?: RecognitionCtor };
  return w.SpeechRecognition || w.webkitSpeechRecognition || null;
}

const INTENTS: { mode: ChatMode; label: string; tag: string; icon: React.ReactNode }[] = [
  { mode: "light", label: "Just chat", tag: "Casual companionship", icon: <IconCup size={22} /> },
  { mode: "understand", label: "I\u2019m trying to figure out my feelings", tag: "Emotional understanding", icon: <IconLotus size={22} /> },
  { mode: "solve", label: "Can we think this through together?", tag: "Clarity and problem-solving", icon: <IconChecklist size={22} /> },
  { mode: "listen", label: "I wish someone would just listen", tag: "Emotional release", icon: <IconChatDots size={22} /> },
];

function sortMessages(list: Message[]): Message[] {
  return list.slice().sort((a, b) => (a.created_at < b.created_at ? -1 : a.created_at > b.created_at ? 1 : 0));
}

function mergeMessages(list: Message[], add: Message): Message[] {
  if (list.some((m) => m.id === add.id)) return list;
  return sortMessages([...list, add]);
}

function greeting(): string {
  const h = new Date().getHours();
  return h < 12 ? "Good morning," : h < 17 ? "Good afternoon," : "Good evening,";
}

export default function Chat({ ctx, chatId: routeChatId }: { ctx: AppCtx; chatId: string }) {
  const { profile, plan } = ctx;
  const validRoute = !routeChatId || UUID_RE.test(routeChatId);

  const [loading, setLoading] = useState(!!routeChatId && validRoute);
  const [missing, setMissing] = useState(!validRoute);
  const [chat, setChat] = useState<ChatT | null>(null);
  const [messages, setMessages] = useState<Message[]>([]);
  const [input, setInput] = useState("");
  const [mode, setMode] = useState<ChatMode>("open");
  const [thinking, setThinking] = useState(false);
  const [notice, setNotice] = useState<{ kind: "error" | "info"; text: string; retry?: boolean } | null>(null);
  const [showFeedback, setShowFeedback] = useState(false);
  const [micOn, setMicOn] = useState(false);
  const [micSupported, setMicSupported] = useState(false);

  // Refs hold values that timers and callbacks need to read at the moment they run.
  const mountedRef = useRef(true);
  const chatIdRef = useRef<string>(validRoute ? routeChatId : "");
  const inputRef = useRef("");
  const lastKeyRef = useRef(0);
  const micOnRef = useRef(false);
  const wantMicRef = useRef(false);
  const recRef = useRef<RecognitionLike | null>(null);
  const timerRef = useRef<ReturnType<typeof setTimeout> | null>(null);
  const timerPendingRef = useRef(false);
  const reqSeqRef = useRef(0);
  const savingRef = useRef(false);
  const userMsgCountRef = useRef(0);
  const endRef = useRef<HTMLDivElement | null>(null);
  const textareaRef = useRef<HTMLTextAreaElement | null>(null);

  const speechLang = LANGUAGES.find((l) => l.code === profile.language)?.speech || "en-IN";

  const ended = chat?.status === "ended";
  const canChat = !plan || plan.allowed;

  // ---------- helpers ----------
  const stopSpeaking = useCallback(() => {
    try {
      if (typeof window !== "undefined" && "speechSynthesis" in window) window.speechSynthesis.cancel();
    } catch {
      /* ignore */
    }
  }, []);

  const speak = useCallback(
    (text: string) => {
      try {
        if (!profile.voice_enabled || typeof window === "undefined" || !("speechSynthesis" in window)) return;
        const synth = window.speechSynthesis;
        const voices = synth.getVoices();
        const prefix = speechLang.slice(0, 2).toLowerCase();
        const match = pickVoice(voices, speechLang);
        // If this language has no voice on her device, stay silent rather than mispronounce.
        if (!match && prefix !== "en") return;
        const u = new SpeechSynthesisUtterance(text);
        u.lang = speechLang;
        if (match) u.voice = match;
        u.rate = 0.96;
        u.pitch = 1.05;
        synth.cancel();
        synth.speak(u);
      } catch {
        /* voice is a bonus; never break the chat */
      }
    },
    [profile.voice_enabled, speechLang]
  );

  const syncMessages = useCallback(async (id: string) => {
    try {
      const list = await fetchMessages(id);
      if (mountedRef.current) setMessages(list);
    } catch {
      /* keep what is on screen */
    }
  }, []);

  // ---------- the reply ----------
  const fetchReply = useCallback(async () => {
    const id = chatIdRef.current;
    if (!id || !mountedRef.current) return;
    const seq = ++reqSeqRef.current;
    setThinking(true);
    setNotice(null);

    const { status, body } = await requestReply(id);
    if (!mountedRef.current || seq !== reqSeqRef.current) return; // a newer request owns the screen

    if (status === 200 && body.blocked) {
      setThinking(false);
      track("Limit Reached", { reason: body.reason || "unknown" });
      await ctx.refreshPlan();
      return;
    }

    if (status === 200 && body.ok && body.reply && body.messageId) {
      const msg: Message = {
        id: body.messageId,
        chat_id: id,
        role: "assistant",
        content: body.reply,
        kind: body.kind === "safety" ? "safety" : "normal",
        created_at: body.createdAt || new Date().toISOString(),
      };
      setMessages((prev) => mergeMessages(prev, msg));
      setThinking(false);
      track("Reply Received", { kind: msg.kind, wrap_up: !!body.wrapUp });
      if (msg.kind === "safety") track("Safety Shown", { concern: body.concern || "unknown" });
      if (body.forgot === "that" || body.forgot === "everything") track("Memory Forgotten", { how: body.forgot });
      if (msg.kind === "normal") speak(stripMarkdown(msg.content));
      void ctx.refreshPlan();
      return;
    }

    if (status === 409) {
      // Superseded by something newer, or already answered elsewhere.
      if (timerPendingRef.current) return; // a newer send is about to ask again
      setThinking(false);
      await syncMessages(id);
      return;
    }

    setThinking(false);
    if (status === 401) {
      setNotice({ kind: "error", text: "Your sign-in has expired. Please sign out and sign in again." });
    } else if (status === 403) {
      setNotice({ kind: "error", text: "Please finish setting up your account in Settings first." });
    } else if (status === 404) {
      setNotice({ kind: "error", text: "This chat could not be found." });
    } else if (status === 0) {
      setNotice({ kind: "error", text: "You seem to be offline. Your message is saved. Try again when you are connected.", retry: true });
    } else {
      setNotice({
        kind: "error",
        text: "I could not reply just now. Nothing was lost, and this did not use up your messages.",
        retry: true,
      });
    }
  }, [ctx, speak, syncMessages]);

  // Wait until she has stopped typing / talking, then ask for the reply.
  const attemptReply = useCallback(() => {
    timerPendingRef.current = false;
    if (!mountedRef.current) return;
    const typing = inputRef.current.trim().length > 0 && Date.now() - lastKeyRef.current < TYPING_IDLE_MS;
    if (typing || micOnRef.current) {
      timerPendingRef.current = true;
      timerRef.current = setTimeout(attemptReply, 500);
      return;
    }
    void fetchReply();
  }, [fetchReply]);

  const scheduleReply = useCallback(
    (delay = REPLY_DEBOUNCE_MS) => {
      if (timerRef.current) clearTimeout(timerRef.current);
      timerPendingRef.current = true;
      setThinking(true);
      timerRef.current = setTimeout(attemptReply, delay);
    },
    [attemptReply]
  );

  // ---------- loading an existing chat ----------
  useEffect(() => {
    mountedRef.current = true;
    setMicSupported(!!getRecognitionCtor());
    let cancelled = false;

    (async () => {
      if (!routeChatId || !validRoute) return;
      try {
        const [c, list] = await Promise.all([getChat(routeChatId), fetchMessages(routeChatId)]);
        if (cancelled) return;
        if (!c) {
          setMissing(true);
        } else {
          setChat(c);
          setMessages(list);
          userMsgCountRef.current = list.filter((m) => m.role === "user").length;
          // If she left while a reply was still on its way, finish it now.
          const last = list[list.length - 1];
          if (c.status === "open" && last && last.role === "user" && (!plan || plan.allowed)) scheduleReply(300);
        }
      } catch {
        if (!cancelled) setNotice({ kind: "error", text: "We could not open this chat. Please try again." });
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
      mountedRef.current = false;
      if (timerRef.current) clearTimeout(timerRef.current);
      wantMicRef.current = false;
      try {
        recRef.current?.abort();
      } catch {
        /* ignore */
      }
      stopSpeaking();
    };
    // Only on first load of this chat. (The parent re-creates this screen for a different chat.)
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  useEffect(() => {
    endRef.current?.scrollIntoView({ block: "end" });
  }, [messages.length, thinking]);

  // ---------- sending ----------
  async function send() {
    const text = input.trim();
    if (!text || savingRef.current || ended || !canChat) return;
    if (text.length > MAX_MESSAGE_CHARS) {
      setNotice({ kind: "error", text: `That message is a bit long. Please keep it under ${MAX_MESSAGE_CHARS} characters, or send it in parts.` });
      return;
    }
    savingRef.current = true;
    stopSpeaking();
    setNotice(null);

    try {
      let id = chatIdRef.current;
      let activeChat = chat;
      if (!id) {
        const c = await createChat(ctx.userId, mode, makeTitle(text));
        id = c.id;
        chatIdRef.current = id;
        activeChat = c;
        setChat(c);
        track("Chat Started", { mode });
        try {
          window.history.replaceState(null, "", `#/chat/${id}`);
        } catch {
          /* ignore */
        }
      }
      const saved = await insertUserMessage(ctx.userId, id, text);
      if (!mountedRef.current) return;
      setInput("");
      inputRef.current = "";
      setMessages((prev) => mergeMessages(prev, saved));
      if (userMsgCountRef.current === 0) track("First Message Sent", { mode: activeChat?.mode || mode });
      userMsgCountRef.current += 1;
      track("Message Sent", { chars: text.length });
      scheduleReply();
    } catch {
      if (mountedRef.current) setNotice({ kind: "error", text: "Your message could not be saved. It is still in the box, so you can try again." });
    } finally {
      savingRef.current = false;
    }
  }

  function onKeyDown(e: React.KeyboardEvent<HTMLTextAreaElement>) {
    lastKeyRef.current = Date.now();
    if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) {
      // On phones Enter adds a new line; on computers Enter sends.
      const finePointer = typeof window !== "undefined" && window.matchMedia && window.matchMedia("(pointer: fine)").matches;
      if (finePointer) {
        e.preventDefault();
        void send();
      }
    }
  }

  function onChange(e: React.ChangeEvent<HTMLTextAreaElement>) {
    setInput(e.target.value);
    inputRef.current = e.target.value;
    lastKeyRef.current = Date.now();
    stopSpeaking(); // never talk over her
  }

  // ---------- voice input ----------
  function toggleMic() {
    if (micOnRef.current) {
      wantMicRef.current = false;
      try {
        recRef.current?.stop();
      } catch {
        /* ignore */
      }
      micOnRef.current = false;
      setMicOn(false);
      return;
    }
    const Ctor = getRecognitionCtor();
    if (!Ctor) {
      setNotice({ kind: "info", text: "Voice typing is not available in this browser. Chrome on your phone or computer works best." });
      return;
    }
    stopSpeaking();
    const rec = new Ctor();
    rec.continuous = true;
    rec.interimResults = false;
    rec.lang = speechLang;
    rec.onresult = (e) => {
      let add = "";
      for (let i = e.resultIndex; i < e.results.length; i++) {
        if (e.results[i].isFinal) add += e.results[i][0].transcript + " ";
      }
      if (add) {
        const next = (inputRef.current ? inputRef.current.replace(/\s*$/, " ") : "") + add;
        inputRef.current = next.slice(0, MAX_MESSAGE_CHARS);
        setInput(inputRef.current);
        lastKeyRef.current = Date.now();
      }
    };
    rec.onerror = (e) => {
      if (e.error === "not-allowed" || e.error === "service-not-allowed") {
        wantMicRef.current = false;
        setNotice({ kind: "error", text: "The microphone is blocked. Allow it in your browser settings to use voice." });
      } else if (e.error === "language-not-supported") {
        wantMicRef.current = false;
        setNotice({ kind: "info", text: "Voice typing for this language is not supported on your device. You can type instead." });
      }
      // "no-speech" and "aborted" are normal; onend decides what to do.
    };
    rec.onend = () => {
      // Browsers stop listening after a pause. Keep going until she taps the mic.
      if (wantMicRef.current && mountedRef.current) {
        try {
          rec.start();
          return;
        } catch {
          /* fall through and turn the mic off */
        }
      }
      micOnRef.current = false;
      if (mountedRef.current) setMicOn(false);
    };
    recRef.current = rec;
    wantMicRef.current = true;
    try {
      rec.start();
      micOnRef.current = true;
      setMicOn(true);
    } catch {
      wantMicRef.current = false;
      setNotice({ kind: "error", text: "We couldn't reach your microphone. Please allow microphone access in your browser, or just type instead." });
    }
  }

  // ---------- ending / new ----------
  async function endThisChat() {
    const id = chatIdRef.current;
    if (!id || thinking) return;
    try {
      await endChat(id);
      if (!mountedRef.current) return;
      setChat((c) => (c ? { ...c, status: "ended", ended_at: new Date().toISOString() } : c));
      track("Chat Ended", { user_messages: userMsgCountRef.current });
      setShowFeedback(true);
    } catch {
      setNotice({ kind: "error", text: "Could not end the chat. Please try again." });
    }
  }

  function startNew() {
    // A fresh page for a fresh chat.
    if (chatIdRef.current) {
      window.location.hash = "/chat";
      window.location.reload();
    } else {
      setMessages([]);
      setInput("");
      textareaRef.current?.focus();
    }
  }

  // ---------- screens ----------
  if (loading) return <Spinner label="Opening your chat…" />;

  if (missing) {
    return (
      <div className="card">
        <p>This chat could not be found. It may have been deleted.</p>
        <button className="btn" onClick={() => ctx.go("/chat")}>Start a new chat</button>
      </div>
    );
  }

  const hasMessages = messages.length > 0;
  const name = profile.display_name.trim();
  const daysAway = profile.last_seen_at ? (Date.now() - new Date(profile.last_seen_at).getTime()) / 86400000 : 0;
  const showCheckin = !hasMessages && !chat && profile.checkins_enabled && daysAway >= 2;

  let blockedCard: React.ReactNode = null;
  if (plan && !plan.allowed && !ended) {
    const text =
      plan.state === "trial_ended"
        ? "Your 7-day free trial has ended. Your chats and memories are safe, and you can still read or delete them any time. To keep talking, take a look at the plan."
        : plan.state === "cancelled"
          ? "Your subscription has ended. Your chats and memories are safe. You can restart any time."
          : plan.block_reason === "monthly_limit"
            ? "You have used all the messages in this month's plan. Your chats and memories are safe. You can add extra messages or change your plan, or your allowance starts fresh at your next renewal."
          : "That is all the messages for today. I'll be here tomorrow. You can also see the plan if you would like to talk more each day.";
    blockedCard = (
      <div className="card warm">
        <p>{text}</p>
        <p className="small muted">
          If you need urgent help: call <a href="tel:112">112</a> (emergency), <a href="tel:14416">14416</a> (Tele-MANAS, free
          support) or <a href="tel:181">181</a> (Women Helpline).
        </p>
        <button className="btn" onClick={() => ctx.go("/plans")}>See plan</button>
      </div>
    );
  }

  // Monthly allowance notices (80% and 100%). Shown beside the composer, never inside or over a reply.
  const mLimit = plan?.state === "subscribed" ? plan.monthly_limit || 0 : 0;
  const mUsed = plan?.monthly_used || 0;
  const monthNote =
    mLimit > 0 && mUsed >= mLimit
      ? "You have used all of this month's messages."
      : mLimit > 0 && mUsed >= Math.ceil(mLimit * 0.8)
        ? `You have used 80% of this month's messages (${Math.max(mLimit - mUsed, 0)} left).`
        : "";
  const lowNote =
    monthNote ||
    (plan && plan.allowed && !plan.wrap_up && plan.daily_limit > 0 && plan.remaining > 0 && plan.remaining <= 5
      ? `${plan.remaining} message${plan.remaining === 1 ? "" : "s"} left for today.`
      : "");

  return (
    <div className="chatwrap">
      {showFeedback && chat ? (
        <FeedbackModal userId={ctx.userId} chatId={chat.id} onClose={() => setShowFeedback(false)} />
      ) : null}

      {hasMessages && canChat && !ended ? (
        <div className="chat-head">
          <span className="muted small">Your chat with Divae</span>
          <button className="btn ghost endbtn" onClick={endThisChat} disabled={thinking}>
            End chat
          </button>
        </div>
      ) : null}

      <div className="msgs" aria-live="polite">
        {!hasMessages ? (
          <div className="stack" style={{ marginTop: "1rem" }}>
            <p className="hello-eyebrow">{greeting()}</p>
            <h1 className="hello">
              {name ? `${name}, what\u2019s on ` : "What\u2019s on "}
              <span className="hello-em">
                your mind
                <svg className="hello-squiggle" viewBox="0 0 200 14" preserveAspectRatio="none" aria-hidden="true" focusable="false">
                  <path d="M3 9 C 40 2, 90 2, 130 7 S 180 10, 197 4" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
                </svg>
              </span>
              ?
              <svg className="hello-heart" viewBox="0 0 24 24" aria-hidden="true" focusable="false">
                <path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.4A4 4 0 0 1 19 10c0 5.6-7 10-7 10Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
              </svg>
            </h1>
            <p className="hello-sub">You can type or talk, and I won&apos;t interrupt.</p>
            {showCheckin ? (
              <Notice>It has been a few days. I&apos;m glad you&apos;re back. How have you been?</Notice>
            ) : null}
            <div className="starters" role="radiogroup" aria-label="How would you like me to listen">
              {INTENTS.map((o) => (
                <button
                  key={o.mode}
                  role="radio"
                  aria-checked={mode === o.mode}
                  className={`starter ${mode === o.mode ? "on" : ""}`}
                  onClick={() => {
                    setMode(mode === o.mode ? "open" : o.mode);
                    textareaRef.current?.focus();
                  }}
                >
                  <span className="starter-icon" aria-hidden="true">{o.icon}</span>
                  <span className="starter-text">
                    <span className="starter-label">{o.label}</span>
                    <span className="starter-tag">{o.tag}</span>
                  </span>
                </button>
              ))}
            </div>
          </div>
        ) : null}

        {messages.map((m) => (
          <div key={m.id} className={`msg-row ${m.role}`}>
            {m.role === "assistant" ? (
              <div className="msg-line">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img className="msg-avatar" src="/mark.png" alt="" width={30} height={30} aria-hidden="true" />
                <div className={`bubble assistant${m.kind === "safety" ? " safety" : ""}`}><MessageText text={m.content} /></div>
              </div>
            ) : (
              <div className={`bubble user${m.local === "failed" ? " failed" : ""}`}>{m.content}</div>
            )}
            {m.kind === "safety" ? <SafetyCard /> : null}
          </div>
        ))}

        {thinking ? <div className="thinking" aria-live="polite">Divae is with you…</div> : null}
        <div ref={endRef} />
      </div>

      {notice ? (
        <Notice kind={notice.kind === "error" ? "error" : "info"}>
          {notice.text}{" "}
          {notice.retry ? (
            <button className="btn secondary" style={{ minHeight: 36, padding: "0.3rem 0.9rem", marginLeft: "0.4rem" }} onClick={() => void fetchReply()}>
              Try again
            </button>
          ) : null}
        </Notice>
      ) : null}

      {blockedCard}

      {ended ? (
        <div className="card">
          <p>This chat has ended. Anything you shared still counts toward what I remember, unless you remove it in Memory &amp; privacy.</p>
          <button className="btn" onClick={startNew}>Start a new chat</button>
        </div>
      ) : canChat ? (
        <div className="composer">
          {plan?.wrap_up ? (
            <p className="small muted">
              {plan.block_reason === "monthly_limit" || (plan.monthly_remaining === 0 && !plan.credits_remaining)
                ? "You have reached this month's messages. I'll close our chat gently."
                : "You have reached today's messages. I'll close our chat gently."}
            </p>
          ) : null}
          <div className="tools">
            <textarea
              ref={textareaRef}
              rows={1}
              value={input}
              maxLength={MAX_MESSAGE_CHARS}
              onChange={onChange}
              onKeyDown={onKeyDown}
              placeholder="Tell me what's on your mind..."
              aria-label="Your message"
              style={{ flex: 1 }}
            />
            {micSupported ? (
              <button className={`iconbtn ${micOn ? "on" : ""}`} onClick={toggleMic} aria-pressed={micOn} aria-label={micOn ? "Stop voice typing" : "Start voice typing"} title="Voice typing">
                {micOn ? <IconStop /> : <IconMic />}
              </button>
            ) : null}
            <button className="sendbtn" onClick={() => void send()} disabled={!input.trim()} aria-label="Send">
              <IconSend />
            </button>
          </div>
          {lowNote || micOn ? (
            <div className="small muted" style={{ marginTop: "0.4rem", paddingLeft: "0.4rem" }}>
              {lowNote || "Listening… tap the square when you are done."}
            </div>
          ) : null}
        </div>
      ) : hasMessages && !ended ? (
        <div className="row" style={{ marginBottom: "0.8rem" }}>
          <button className="btn ghost" onClick={endThisChat} disabled={thinking}>End chat</button>
        </div>
      ) : null}
    </div>
  );
}
