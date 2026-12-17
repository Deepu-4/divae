"use client";

import { useEffect, useState } from "react";
import type { PlanStatus } from "@/lib/types";
import { IconChat, IconClose, IconHistory, IconMemory, IconMenu, IconSettings } from "./icons";

const LINKS: { key: string; href: string; label: string; icon: React.ReactNode }[] = [
  { key: "chat", href: "#/chat", label: "Chat", icon: <IconChat /> },
  { key: "history", href: "#/history", label: "History", icon: <IconHistory /> },
  { key: "memory", href: "#/memory", label: "Memory", icon: <IconMemory /> },
  { key: "settings", href: "#/settings", label: "Settings", icon: <IconSettings /> },
];

/** "Free trial · 3 days left", or "" when it does not apply. */
function trialChip(plan: PlanStatus | null | undefined): string {
  if (!plan || plan.state !== "trial") return "";
  const end = new Date(plan.trial_ends_at).getTime();
  if (!Number.isFinite(end)) return "";
  const days = Math.ceil((end - Date.now()) / 86400000);
  if (days <= 0) return "";
  return `Free trial \u00b7 ${days} day${days === 1 ? "" : "s"} left`;
}

export default function Shell({
  section,
  plan,
  children,
}: {
  section: string;
  plan?: PlanStatus | null;
  children: React.ReactNode;
}) {
  // Plan and checkout live under Settings now.
  const active = section === "checkout" || section === "plans" ? "settings" : section;
  const chip = trialChip(plan);
  const [open, setOpen] = useState(false);

  // Close the phone menu when she moves to another page, or presses Escape.
  useEffect(() => {
    setOpen(false);
  }, [section]);
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => {
      if (e.key === "Escape") setOpen(false);
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [open]);

  return (
    <div className="page">
      <header className="topbar">
        <div className="topbar-left">
          <span className="brand brand-row">
            {/* eslint-disable-next-line @next/next/no-img-element */}
            <img src="/mark.png" alt="" width={28} height={28} aria-hidden="true" />
            Divae
          </span>
          {chip ? (
            <a className="trial-chip" href="#/plans" aria-label={chip}>
              {chip}
            </a>
          ) : null}
        </div>
        <button
          type="button"
          className="nav-toggle"
          aria-expanded={open}
          aria-controls="main-nav"
          aria-label={open ? "Close menu" : "Open menu"}
          onClick={() => setOpen((o) => !o)}
        >
          {open ? <IconClose size={22} /> : <IconMenu size={22} />}
        </button>
        <nav id="main-nav" className={`topnav ${open ? "open" : ""}`} aria-label="Main">
          {LINKS.map((l) => (
            <a
              key={l.key}
              href={l.href}
              title={l.label}
              className={active === l.key ? "active" : ""}
              aria-current={active === l.key ? "page" : undefined}
              onClick={() => setOpen(false)}
            >
              {l.icon}
              <span>{l.label}</span>
            </a>
          ))}
        </nav>
      </header>
      <main style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>{children}</main>
    </div>
  );
}
