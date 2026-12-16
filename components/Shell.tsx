"use client";

const LINKS: { key: string; href: string; label: string }[] = [
  { key: "chat", href: "#/chat", label: "Chat" },
  { key: "history", href: "#/history", label: "History" },
  { key: "memory", href: "#/memory", label: "Memory & privacy" },
  { key: "plans", href: "#/plans", label: "Plan" },
  { key: "settings", href: "#/settings", label: "Settings" },
];

export default function Shell({ section, children }: { section: string; children: React.ReactNode }) {
  const active = section === "checkout" ? "plans" : section;
  return (
    <div className="page">
      <nav className="nav" aria-label="Main">
        <span className="brand brand-row">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/mark.png" alt="" width={28} height={28} aria-hidden="true" />
          DIVAE
        </span>
        {LINKS.map((l) => (
          <a key={l.key} href={l.href} className={active === l.key ? "active" : ""} aria-current={active === l.key ? "page" : undefined}>
            {l.label}
          </a>
        ))}
      </nav>
      <main style={{ flex: 1, display: "flex", flexDirection: "column", minHeight: 0 }}>{children}</main>
    </div>
  );
}
