"use client";
import { useEffect, useState } from "react";
import { deleteAccount, deleteAllMemories, deleteMemory, listMemories } from "@/lib/api";
import { track } from "@/lib/analytics";
import type { Memory } from "@/lib/types";
import type { AppCtx } from "./ctx";
import { Notice, Spinner } from "./ui";

export default function MemoryPrivacy({ ctx }: { ctx: AppCtx }) {
  const [memories, setMemories] = useState<Memory[] | null>(null);
  const [error, setError] = useState("");
  const [info, setInfo] = useState("");
  const [busy, setBusy] = useState(false);
  const [confirmClear, setConfirmClear] = useState(false);
  const [confirmDelete, setConfirmDelete] = useState(false);

  useEffect(() => {
    let cancelled = false;
    listMemories()
      .then((m) => !cancelled && setMemories(m))
      .catch(() => !cancelled && setError("We could not load your memories. Please refresh."));
    return () => {
      cancelled = true;
    };
  }, []);

  async function toggleMemory(on: boolean) {
    setError("");
    setInfo("");
    try {
      await ctx.saveProfile({ memory_enabled: on });
      track("Memory Choice Made", { memory_on: on, from: "settings" });
      setInfo(on ? "Memory is on. I'll remember what matters to you." : "Memory is off. I won't save anything new. What is already saved is kept until you remove it.");
    } catch {
      setError("We could not change that. Please try again.");
    }
  }

  async function removeOne(id: string) {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await deleteMemory(id);
      setMemories((prev) => (prev || []).filter((m) => m.id !== id));
      track("Memory Forgotten", { how: "single" });
    } catch {
      setError("We could not remove that. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function clearAll() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await deleteAllMemories(ctx.userId);
      setMemories([]);
      setConfirmClear(false);
      track("Memory Forgotten", { how: "everything" });
    } catch {
      setError("We could not clear your memories. Please try again.");
    } finally {
      setBusy(false);
    }
  }

  async function removeAccount() {
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      await deleteAccount();
      track("Account Deleted");
      await ctx.signOut();
    } catch {
      setError("We could not delete your account. Please try again.");
      setBusy(false);
    }
  }

  return (
    <div>
      <h1 className="pg-title">Memory &amp; privacy</h1>
      <p className="pg-sub">You are in charge of what I remember. Nothing here changes unless you change it.</p>
      {error ? <Notice kind="error">{error}</Notice> : null}
      {info ? <Notice kind="ok">{info}</Notice> : null}

      <div className="card">
        <label className="toggle" htmlFor="memtoggle">
          <input id="memtoggle" type="checkbox" checked={ctx.profile.memory_enabled} onChange={(e) => toggleMemory(e.target.checked)} />
          <span>
            <strong>Remember me</strong>
            <br />
            <span className="muted">I keep what you tell me until you ask me to forget. You can also say &ldquo;forget that&rdquo; in any chat.</span>
          </span>
        </label>
      </div>

      <h2 className="sec-title">What I remember</h2>
      <p className="sec-sub">These are the things I have kept so far. You can remove any of them.</p>
      {memories === null && !error ? <Spinner /> : null}
      {memories && memories.length === 0 ? (
        <div className="card empty-card"><p className="muted" style={{ marginBottom: 0 }}>Nothing saved yet.</p></div>
      ) : null}
      {memories && memories.length > 0 ? (
        <ul className="chatlist">
          {memories.map((m) => (
            <li key={m.id} className="chatitem memitem">
              <div className="memitem-text">{m.content}</div>
              <button className="btn ghost chatitem-del" onClick={() => removeOne(m.id)} disabled={busy} aria-label={`Forget: ${m.content}`}>
                Forget
              </button>
            </li>
          ))}
        </ul>
      ) : null}

      {memories && memories.length > 0 ? (
        !confirmClear ? (
          <button className="btn ghost" onClick={() => setConfirmClear(true)}>Forget everything</button>
        ) : (
          <div className="card warm">
            <p>Forget everything I remember about you? This cannot be undone.</p>
            <div className="row">
              <button className="btn danger" onClick={clearAll} disabled={busy}>{busy ? "Clearing…" : "Yes, forget everything"}</button>
              <button className="btn ghost" onClick={() => setConfirmClear(false)} disabled={busy}>Cancel</button>
            </div>
          </div>
        )
      ) : null}

      <h2 className="sec-title">Your privacy</h2>
      <div className="card">
        <p className="small">Your chats and memories are stored under your account and are only visible to you. We do not sell your information.</p>
        <p className="small">Usage numbers (like which screens are used) help us improve Divae. They never include what you write, and they are linked to a random ID, not your name or email.</p>
        <p className="small">Divae is an AI. It cannot diagnose, treat or give medical advice. For health concerns please see a doctor.</p>
        <p className="small" style={{ marginBottom: 0 }}>
          If you share something that sounds like you may be in danger, Divae will show helpline numbers and keep a private safety note so it can look after you properly.
        </p>
      </div>

      <h2 className="sec-title">Delete my account</h2>
      {!confirmDelete ? (
        <button className="btn ghost" onClick={() => setConfirmDelete(true)}>Delete my account and everything in it</button>
      ) : (
        <div className="card warm">
          <p>This permanently deletes your account, chats, memories and feedback. It cannot be undone.</p>
          <div className="row">
            <button className="btn danger" onClick={removeAccount} disabled={busy}>{busy ? "Deleting…" : "Yes, delete everything"}</button>
            <button className="btn ghost" onClick={() => setConfirmDelete(false)} disabled={busy}>Cancel</button>
          </div>
        </div>
      )}
    </div>
  );
}
