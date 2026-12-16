"use client";
import { useEffect, useState } from "react";
import { deleteAllChats, deleteChat, listChats } from "@/lib/api";
import { track } from "@/lib/analytics";
import type { Chat } from "@/lib/types";
import type { AppCtx } from "./ctx";
import { Notice, Spinner } from "./ui";

function when(iso: string): string {
  try {
    return new Date(iso).toLocaleString(undefined, { day: "numeric", month: "short", hour: "2-digit", minute: "2-digit" });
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
      <h1>Your chats</h1>
      <p className="muted">Only you can see these. Deleting a chat does not remove what I remember about you. Manage that in Memory &amp; privacy.</p>
      {error ? <Notice kind="error">{error}</Notice> : null}
      {chats === null && !error ? <Spinner /> : null}

      {chats && chats.length === 0 ? (
        <div className="card">
          <p>No chats yet.</p>
          <button className="btn" onClick={() => ctx.go("/chat")}>Start talking</button>
        </div>
      ) : null}

      {chats && chats.length > 0 ? (
        <>
          <div className="card">
            <ul className="list">
              {chats.map((c) => (
                <li key={c.id}>
                  <div>
                    <a href={`#/chat/${c.id}`}>{c.title || "Chat"}</a>
                    <div className="small muted">
                      {when(c.updated_at)} {c.status === "ended" ? "· ended" : ""}
                    </div>
                  </div>
                  <button className="btn ghost" style={{ minHeight: 40, padding: "0.3rem 0.9rem" }} onClick={() => remove(c.id)} disabled={busy} aria-label={`Delete chat ${c.title}`}>
                    Delete
                  </button>
                </li>
              ))}
            </ul>
          </div>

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
