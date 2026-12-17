"use client";
import { useEffect, useState } from "react";
import { deleteAllChats, deleteChat, listChats } from "@/lib/api";
import { track } from "@/lib/analytics";
import type { Chat } from "@/lib/types";
import type { AppCtx } from "./ctx";
import { IconChat } from "./icons";
import { Notice, Spinner } from "./ui";

function when(iso: string): string {
  try {
    const d = new Date(iso);
    const now = new Date();
    const time = d.toLocaleTimeString(undefined, { hour: "numeric", minute: "2-digit" });
    const startOf = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const days = Math.round((startOf(now) - startOf(d)) / 86400000);
    if (days === 0) return `Today, ${time}`;
    if (days === 1) return `Yesterday, ${time}`;
    const date = d.toLocaleDateString(undefined, { day: "numeric", month: "short", year: d.getFullYear() === now.getFullYear() ? undefined : "numeric" });
    return `${date}, ${time}`;
  } catch {
    return "";
  }
}

export default function History({ ctx }: { ctx: AppCtx }) {
  const [chats, setChats] = useState<Chat[] | null>(null);
  const [error, setError] = useState("");
  const [confirmAll, setConfirmAll] = useState(false);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listChats()
      .then((c) => !cancelled && setChats(c))
      .catch(() => !cancelled && setError("We could not load your chats. Please refresh."));
    return () => {
      cancelled = true;
    };
  }, []);

  async function remove(id: string) {
    if (busy) return;
    if (!window.confirm("Delete this chat? This cannot be undone.")) return;
    setBusy(true);
    setError("");
    try {
      await deleteChat(id);
      setChats((prev) => (prev || []).filter((c) => c.id !== id));
    } catch {
      setError("We could not delete that chat. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function removeAll() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await deleteAllChats(ctx.userId);
      setChats([]);
      setConfirmAll(false);
      track("History Deleted");
    } catch {
      setError("We could not delete your history. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="pg-title">Your chats</h1>
      <p className="pg-sub">Only you can see these. Deleting a chat does not remove what I remember about you. Manage that in Memory &amp; privacy.</p>
      {error ? <Notice kind="error">{error}</Notice> : null}
      {chats === null && !error ? <Spinner /> : null}

      {chats && chats.length === 0 ? (
        <div className="card empty-card">
          <span className="empty-icon" aria-hidden="true"><IconChat size={26} /></span>
          <p>No chats yet. When you talk to Divae, your conversations will be here to revisit.</p>
          <button className="btn" onClick={() => ctx.go("/chat")}>Start talking</button>
        </div>
      ) : null}

      {chats && chats.length > 0 ? (
        <>
          <ul className="chatlist">
            {chats.map((c) => (
              <li key={c.id} className="chatitem">
                <a className="chatitem-main" href={`#/chat/${c.id}`}>
                  <span className="chatitem-icon" aria-hidden="true"><IconChat size={20} /></span>
                  <span className="chatitem-text">
                    <span className="chatitem-title">{c.title || "Chat"}</span>
                    <span className="chatitem-meta">
                      {when(c.updated_at)}
                      {c.status === "ended" ? <span className="pill-ended">Ended</span> : null}
                    </span>
                  </span>
                </a>
                <button className="btn ghost chatitem-del" onClick={() => remove(c.id)} disabled={busy} aria-label={`Delete chat ${c.title || "Chat"}`}>
                  Delete
                </button>
              </li>
            ))}
          </ul>

          {!confirmAll ? (
            <button className="btn ghost" onClick={() => setConfirmAll(true)}>Delete all chats</button>
          ) : (
            <div className="card warm">
              <p>Delete all your chats? This cannot be undone.</p>
              <div className="row">
                <button className="btn danger" onClick={removeAll} disabled={busy}>{busy ? "Deleting…" : "Yes, delete all"}</button>
                <button className="btn ghost" onClick={() => setConfirmAll(false)} disabled={busy}>Cancel</button>
              </div>
            </div>
          )}
        </>
      ) : null}
    </div>
  );
}
