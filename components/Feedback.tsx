"use client";
import { useState } from "react";
import { saveFeedback } from "@/lib/api";
import { track } from "@/lib/analytics";
import { MAX_COMMENT_CHARS } from "@/lib/config";
import { Notice } from "./ui";

type Helped = "not_really" | "a_little" | "yes";
type Kind = "listened" | "helped_think" | "helped_act" | "just_chatted";

const HELPED: { v: Helped; label: string }[] = [
  { v: "yes", label: "Yes, it helped" },
  { v: "a_little", label: "A little" },
  { v: "not_really", label: "Not really" },
];
const KINDS: { v: Kind; label: string }[] = [
  { v: "listened", label: "I felt listened to" },
  { v: "helped_think", label: "It helped me think" },
  { v: "helped_act", label: "It helped me decide what to do" },
  { v: "just_chatted", label: "Just a nice chat" },
];

export default function FeedbackModal({
  userId,
  chatId,
  onClose,
}: {
  userId: string;
  chatId: string;
  onClose: () => void;
}) {
  const [helped, setHelped] = useState<Helped | null>(null);
  const [kind, setKind] = useState<Kind | null>(null);
  const [comment, setComment] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  async function submit() {
    if (!helped || busy) return;
    setBusy(true);
    setError("");
    try {
      await saveFeedback(userId, chatId, helped, kind, comment);
      track("Feedback Submitted", { helped, kind: kind || "none", has_comment: comment.trim().length > 0 });
      onClose();
    } catch {
      setError("We could not save your feedback. You can try again or skip.");
      setBusy(false);
    }
  }

  return (
    <div className="modal-back" role="dialog" aria-modal="true" aria-labelledby="fbt">
      <div className="modal stack">
        <h2 id="fbt">Did this chat help?</h2>
        <p className="muted">Your answer helps make Divae better. It takes 10 seconds, and it is optional.</p>
        {error ? <Notice kind="error">{error}</Notice> : null}

        <div className="chips" role="radiogroup" aria-label="Did it help">
          {HELPED.map((o) => (
            <button key={o.v} role="radio" aria-checked={helped === o.v} className={`chip ${helped === o.v ? "on" : ""}`} onClick={() => setHelped(o.v)}>
              {o.label}
            </button>
          ))}
        </div>

        <div>
          <p className="small muted">What was it closest to? (optional)</p>
          <div className="chips" role="radiogroup" aria-label="What it felt like">
            {KINDS.map((o) => (
              <button key={o.v} role="radio" aria-checked={kind === o.v} className={`chip ${kind === o.v ? "on" : ""}`} onClick={() => setKind(kind === o.v ? null : o.v)}>
                {o.label}
              </button>
            ))}
          </div>
        </div>

        <div>
          <label htmlFor="fbc">Anything you want to add? (optional)</label>
          <textarea id="fbc" rows={3} maxLength={MAX_COMMENT_CHARS} value={comment} onChange={(e) => setComment(e.target.value)} />
        </div>

        <div className="row">
          <button className="btn" disabled={!helped || busy} onClick={submit}>
            {busy ? "Saving…" : "Send"}
          </button>
          <button className="btn ghost" disabled={busy} onClick={onClose}>
            Skip
          </button>
        </div>
      </div>
    </div>
  );
}
