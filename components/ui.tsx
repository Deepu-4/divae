"use client";
import { HELPLINES, PSYCHOLOGIST } from "@/lib/config";

export function Spinner({ label }: { label?: string }) {
  return (
    <div role="status" aria-live="polite">
      <div className="spinner" />
      {label ? <p className="muted" style={{ textAlign: "center" }}>{label}</p> : null}
    </div>
  );
}

export function Notice({ kind = "info", children }: { kind?: "info" | "error" | "ok"; children: React.ReactNode }) {
  return (
    <div className={`notice ${kind === "info" ? "" : kind}`} role={kind === "error" ? "alert" : "status"}>
      {children}
    </div>
  );
}

export function SafetyCard() {
  return (
    <div className="safety-card" role="note">
      <strong>Help is available right now</strong>
      <div className="lines">
        <a className="callbtn" href={`tel:${HELPLINES.emergency.number}`}>
          {HELPLINES.emergency.number} · {HELPLINES.emergency.name}
        </a>
        <a className="callbtn" href={`tel:${HELPLINES.mental.number}`}>
          {HELPLINES.mental.number} · {HELPLINES.mental.name}
        </a>
        <a className="callbtn" href={`tel:${HELPLINES.women.number}`}>
          {HELPLINES.women.number} · {HELPLINES.women.name}
        </a>
      </div>
      <div className="safety-psych">
        <p className="small" style={{ marginBottom: "0.3rem" }}>
          <strong>If you would like to talk to a psychologist</strong>
        </p>
        <p className="small muted" style={{ marginBottom: "0.4rem" }}>
          You can write to {PSYCHOLOGIST.name} ({PSYCHOLOGIST.qualification}), an independent professional who is happy to
          hear from women using Divae.
        </p>
        <a className="callbtn" href={`mailto:${PSYCHOLOGIST.email}`}>
          Email {PSYCHOLOGIST.name}
        </a>
      </div>
      <p className="small muted" style={{ marginTop: "0.6rem", marginBottom: 0 }}>
        Divae is an AI and cannot replace a person who can be with you. Divae cannot see your emails or messages to her.
      </p>
    </div>
  );
}

export function GoogleMark() {
  return (
    <svg width="20" height="20" viewBox="0 0 48 48" aria-hidden="true">
      <path fill="#EA4335" d="M24 9.5c3.5 0 6.6 1.2 9.1 3.6l6.8-6.8C35.8 2.4 30.3 0 24 0 14.6 0 6.5 5.4 2.6 13.2l7.9 6.1C12.4 13.6 17.7 9.5 24 9.5z" />
      <path fill="#4285F4" d="M46.1 24.6c0-1.6-.1-3.1-.4-4.6H24v9h12.4c-.5 2.9-2.2 5.3-4.6 6.9l7.1 5.5c4.3-4 6.8-9.9 6.8-16.8z" />
      <path fill="#FBBC05" d="M10.5 28.7c-.5-1.4-.8-2.9-.8-4.7s.3-3.3.8-4.7l-7.9-6.1C.9 16.4 0 20.100 0 24s.9 7.600 2.600 10.800l7.900-6.100z" />
      <path fill="#34A853" d="M24 48c6.300 0 11.600-2.100 15.500-5.700l-7.100-5.500c-2 1.400-4.600 2.200-8.400 2.200-6.300 0-11.600-4.100-13.500-9.800l-7.900 6.100C6.500 42.600 14.600 48 24 48z" />
    </svg>
  );
}
