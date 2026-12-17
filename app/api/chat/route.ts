import { NextResponse, after } from "next/server";
import { createClient, type SupabaseClient } from "@supabase/supabase-js";
import { callClaude, AiError } from "@/lib/anthropic";
import { detectConcern, mentionsBodyChanges } from "@/lib/safety";
import { detectForget } from "@/lib/forget";
import { asksForTherapist } from "@/lib/therapist";
import { normalizeTurns, parseMemoryFacts, normalizeForCompare, type ChatTurn } from "@/lib/messages";
import {
  buildSystemPrompt,
  MEMORY_EXTRACT_SYSTEM,
  SAFETY_MESSAGES,
  THERAPIST_REPLY,
  FORGET_THAT_REPLY,
  FORGET_NOTHING_REPLY,
  FORGET_EVERYTHING_ASK,
  FORGET_EVERYTHING_DONE,
  FORGET_MEMORY_OFF_REPLY,
} from "@/lib/prompt";
import { MAX_MEMORIES_IN_PROMPT, MAX_MEMORIES_PER_USER, UUID_RE } from "@/lib/config";
import type { ChatApiResponse, ChatMode, LanguageCode, PlanStatus } from "@/lib/types";

export const runtime = "nodejs";
export const maxDuration = 30;

function json(body: ChatApiResponse, status = 200) {
  return NextResponse.json(body, { status, headers: { "Cache-Control": "no-store" } });
}

interface Row {
  id: string;
  role: "user" | "assistant";
  content: string;
  kind: "normal" | "safety";
  created_at: string;
}

export async function POST(req: Request) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
  const anon = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !anon) return json({ error: "server_not_configured" }, 500);

  // ---- 1. Who is asking? ----
  const auth = req.headers.get("authorization") || "";
  const token = auth.toLowerCase().startsWith("bearer ") ? auth.slice(7).trim() : "";
  if (!token) return json({ error: "not_signed_in" }, 401);

  const sb: SupabaseClient = createClient(url, anon, {
    global: { headers: { Authorization: `Bearer ${token}` } },
    auth: { persistSession: false, autoRefreshToken: false, detectSessionInUrl: false },
  });

  const { data: userData, error: userErr } = await sb.auth.getUser(token);
  const user = userData?.user;
  if (userErr || !user) return json({ error: "not_signed_in" }, 401);

  // ---- 2. What is she asking? ----
  let chatId = "";
  try {
    const body = (await req.json()) as { chatId?: unknown };
    chatId = typeof body.chatId === "string" ? body.chatId : "";
  } catch {
    return json({ error: "bad_request" }, 400);
  }
  if (!UUID_RE.test(chatId)) return json({ error: "bad_request" }, 400);

  // ---- 3. Load chat, profile, recent messages (row security keeps this private) ----
  const [chatRes, profRes, msgRes] = await Promise.all([
    sb.from("chats").select("id, mode, status").eq("id", chatId).maybeSingle(),
    sb.from("profiles").select("display_name, language, memory_enabled, voice_enabled, is_adult, onboarded").eq("id", user.id).maybeSingle(),
    sb
      .from("messages")
      .select("id, role, content, kind, created_at")
      .eq("chat_id", chatId)
      .order("created_at", { ascending: false })
      .limit(60),
  ]);

  const chat = chatRes.data;
  const profile = profRes.data;
  if (chatRes.error || !chat) return json({ error: "chat_not_found" }, 404);
  if (!profile || !profile.is_adult || !profile.onboarded) return json({ error: "setup_needed" }, 403);
  if (msgRes.error) return json({ error: "could_not_load" }, 500);

  const rows = ((msgRes.data || []) as Row[]).slice().reverse();
  const lastRow = rows[rows.length - 1];
  if (!lastRow || lastRow.role !== "user") {
    // Already answered (for example a double tap). Nothing to do.
    return json({ error: "already_answered" }, 409);
  }

  // Everything she wrote since the last assistant reply (she may have sent several quick messages).
  const trailing: Row[] = [];
  for (let i = rows.length - 1; i >= 0 && rows[i].role === "user"; i--) trailing.unshift(rows[i]);
  const trailingText = trailing.map((r) => r.content).join("\n");
  const lastUserText = lastRow.content;

  async function saveAssistant(content: string, kind: "normal" | "safety") {
    const { data, error } = await sb
      .from("messages")
      .insert({ chat_id: chatId, user_id: user!.id, role: "assistant", content, kind })
      .select("id, created_at")
      .single();
    if (error || !data) return null;
    await sb.from("chats").update({ updated_at: new Date().toISOString() }).eq("id", chatId);
    return data as { id: string; created_at: string };
  }

  // ---- 4. Safety comes first. Never counted, never blocked by limits. ----
  const concern = detectConcern(trailingText);
  if (concern) {
    const saved = await saveAssistant(SAFETY_MESSAGES[concern], "safety");
    await sb.from("safety_flags").insert({ user_id: user.id, chat_id: chatId, concern });
    if (!saved) return json({ error: "could_not_save" }, 500);
    return json({
      ok: true,
      reply: SAFETY_MESSAGES[concern],
      messageId: saved.id,
      createdAt: saved.created_at,
      kind: "safety",
      concern,
    });
  }

  // ---- 5. "Forget that" / "forget everything" (free, never counted) ----
  const forget = detectForget(lastUserText);
  if (forget) {
    let reply = "";
    let forgot: ChatApiResponse["forgot"];

    if (forget === "everything") {
      reply = FORGET_EVERYTHING_ASK;
      forgot = "confirm";
    } else if (forget === "confirm_everything") {
      const prevAssistant = [...rows].reverse().find((r) => r.role === "assistant");
      if (prevAssistant && prevAssistant.content === FORGET_EVERYTHING_ASK) {
        const { error } = await sb.from("memories").delete().eq("user_id", user.id);
        reply = error ? "I couldn't clear that just now. Please try again, or use Memory & privacy." : FORGET_EVERYTHING_DONE;
        forgot = error ? undefined : "everything";
      } else {
        reply = FORGET_EVERYTHING_ASK;
        forgot = "confirm";
      }
    } else if (!profile.memory_enabled) {
      reply = FORGET_MEMORY_OFF_REPLY;
    } else {
      // "that" = the most recent things saved from this chat (last 30 minutes).
      const since = new Date(Date.now() - 30 * 60 * 1000).toISOString();
      const { data: recent } = await sb
        .from("memories")
        .select("id")
        .eq("user_id", user.id)
        .eq("chat_id", chatId)
        .gte("created_at", since)
        .order("created_at", { ascending: false })
        .limit(3);
      const ids = (recent || []).map((m: { id: string }) => m.id);
      if (ids.length) {
        const { error } = await sb.from("memories").delete().in("id", ids);
        reply = error ? "I couldn't clear that just now. Please try again, or use Memory & privacy." : FORGET_THAT_REPLY;
        forgot = error ? undefined : "that";
      } else {
        reply = FORGET_NOTHING_REPLY;
      }
    }

    const saved = await saveAssistant(reply, "normal");
    if (!saved) return json({ error: "could_not_save" }, 500);
    return json({ ok: true, reply, messageId: saved.id, createdAt: saved.created_at, kind: "normal", forgot });
  }

  // ---- 5b. She asks for a therapist (free, never counted). Safety above always wins. ----
  if (asksForTherapist(lastUserText)) {
    const saved = await saveAssistant(THERAPIST_REPLY, "normal");
    if (!saved) return json({ error: "could_not_save" }, 500);
    return json({ ok: true, reply: THERAPIST_REPLY, messageId: saved.id, createdAt: saved.created_at, kind: "normal" });
  }

  // ---- 6. Plan and daily allowance ----
  const { data: planData, error: planErr } = await sb.rpc("get_plan_status");
  if (planErr || !planData) return json({ error: "could_not_check_plan" }, 500);
  const plan = planData as PlanStatus;
  if (!plan.allowed) {
    const reason = plan.block_reason || (plan.state === "trial_ended" ? "trial_ended" : plan.state === "cancelled" ? "cancelled" : "daily_limit");
    return json({ blocked: true, reason, remaining: 0 }, 200);
  }
  const wrapUp = plan.wrap_up;

  // ---- 7. Build the conversation for the AI ----
  const turns: ChatTurn[] = normalizeTurns(
    rows.filter((r) => r.kind !== "safety").map((r) => ({ role: r.role, content: r.content }))
  );
  if (!turns.length || turns[turns.length - 1].role !== "user") return json({ error: "nothing_to_answer" }, 409);

  let memories: string[] = [];
  if (profile.memory_enabled) {
    const { data: memRows } = await sb
      .from("memories")
      .select("content")
      .eq("user_id", user.id)
      .order("created_at", { ascending: false })
      .limit(MAX_MEMORIES_IN_PROMPT);
    memories = (memRows || []).map((m: { content: string }) => m.content);
  }

  const healthNote = mentionsBodyChanges(trailingText);
  const system = buildSystemPrompt({
    name: profile.display_name || "",
    language: (profile.language || "en") as LanguageCode,
    mode: (chat.mode || "open") as ChatMode,
    memories,
    wrapUp,
    healthNote,
    voice: !!profile.voice_enabled,
  });

  // ---- 8. Ask the AI. A failure costs her nothing. ----
  let reply: string;
  try {
    reply = await callClaude({ system, turns, maxTokens: wrapUp ? 350 : 600, timeoutMs: 24000 });
  } catch (e) {
    const status = e instanceof AiError ? e.status : 502;
    return json({ error: status === 429 ? "busy" : "ai_unavailable" }, 503);
  }

  // If she sent something newer while we were thinking, drop this reply.
  // Her newer message triggers its own request.
  const { data: latest } = await sb
    .from("messages")
    .select("id")
    .eq("chat_id", chatId)
    .order("created_at", { ascending: false })
    .limit(1)
    .maybeSingle();
  if (latest && latest.id !== lastRow.id) return json({ error: "superseded" }, 409);

  const saved = await saveAssistant(reply, "normal");
  if (!saved) return json({ error: "could_not_save" }, 500);

  // Count this reply (after success, so failures never cost a message).
  let remaining: number | null = null;
  try {
    const { data: used } = await sb.rpc("consume_message");
    if (used && typeof (used as { remaining?: number }).remaining === "number") {
      remaining = (used as { remaining: number }).remaining;
    }
  } catch {
    remaining = null;
  }

  // ---- 9. Remember useful things AFTER answering (never slows the reply) ----
  if (profile.memory_enabled && !wrapUp && trailingText.trim().length >= 15) {
    const userId = user.id;
    const existing = memories;
    after(async () => {
      try {
        const raw = await callClaude({
          system: MEMORY_EXTRACT_SYSTEM,
          turns: [
            {
              role: "user",
              content: `HER MESSAGE(S):\n${trailingText.slice(0, 3000)}\n\nDIVAE'S REPLY:\n${reply.slice(0, 1500)}`,
            },
          ],
          maxTokens: 300,
          timeoutMs: 10000,
        });
        let facts = parseMemoryFacts(raw);
        if (!facts.length) return;

        const known = new Set(existing.map(normalizeForCompare));
        facts = facts.filter((f) => !known.has(normalizeForCompare(f)));
        if (!facts.length) return;

        const { count } = await sb.from("memories").select("id", { count: "exact", head: true }).eq("user_id", userId);
        const room = MAX_MEMORIES_PER_USER - (count || 0);
        if (room <= 0) return;

        await sb.from("memories").insert(
          facts.slice(0, room).map((content) => ({ user_id: userId, chat_id: chatId, content }))
        );
      } catch {
        /* remembering is best-effort and must never cause an error */
      }
    });
  }

  return json({
    ok: true,
    reply,
    messageId: saved.id,
    createdAt: saved.created_at,
    kind: "normal",
    remaining,
    wrapUp,
    healthNote,
  });
}
