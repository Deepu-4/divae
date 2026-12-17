"use client";
import { useCallback, useEffect, useState } from "react";
import { IconClose, IconMenu } from "./icons";

export const NAV_ITEMS = [
  { id: "how-it-works", label: "How It Works" },
  { id: "features", label: "Features" },
  { id: "privacy", label: "Privacy" },
  { id: "about", label: "About Us" },
  { id: "team", label: "Our Team" },
] as const;

function prefersReducedMotion(): boolean {
  return typeof window !== "undefined" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
}

/** Scrolls to a section without touching the URL hash (the signed-in app uses the hash for its own pages). */
export function scrollToSection(id: string) {
  const el = document.getElementById(id);
  if (!el) return;
  el.scrollIntoView({ behavior: prefersReducedMotion() ? "auto" : "smooth", block: "start" });
}

export function scrollToTop() {
  window.scrollTo({ top: 0, behavior: prefersReducedMotion() ? "auto" : "smooth" });
}

export default function LandingNav({ onGetStarted, busy }: { onGetStarted: () => void; busy: boolean }) {
  const [open, setOpen] = useState(false);
  const [scrolled, setScrolled] = useState(false);
  const [active, setActive] = useState("");

  // Shadow once she scrolls, and highlight the section she is reading.
  useEffect(() => {
    const onScroll = () => {
      setScrolled(window.scrollY > 8);
      if (window.scrollY < 240) setActive("");
    };
    onScroll();
    window.addEventListener("scroll", onScroll, { passive: true });

    let io: IntersectionObserver | undefined;
    if ("IntersectionObserver" in window) {
      io = new IntersectionObserver(
        (entries) => {
          for (const e of entries) if (e.isIntersecting && window.scrollY >= 240) setActive(e.target.id);
        },
        { rootMargin: "-35% 0px -55% 0px" }
      );
      NAV_ITEMS.forEach((n) => {
        const el = document.getElementById(n.id);
        if (el) io!.observe(el);
      });
    }
    return () => {
      window.removeEventListener("scroll", onScroll);
      io?.disconnect();
    };
  }, []);

  // Close the phone menu with Escape, or when the screen becomes wide.
  useEffect(() => {
    if (!open) return;
    const onKey = (e: KeyboardEvent) => e.key === "Escape" && setOpen(false);
    const onResize = () => window.innerWidth >= 900 && setOpen(false);
    window.addEventListener("keydown", onKey);
    window.addEventListener("resize", onResize);
    return () => {
      window.removeEventListener("keydown", onKey);
      window.removeEventListener("resize", onResize);
    };
  }, [open]);

  const go = useCallback((id: string) => {
    setOpen(false);
    // Let the menu close first so the page does not jump under the scroll.
    window.setTimeout(() => scrollToSection(id), 20);
  }, []);

  return (
    <header className={`lp-header${scrolled || open ? " scrolled" : ""}`}>
      <div className="lp-header-in">
        <a
          className="brand brand-row lp-brand"
          href="/"
          aria-label="Divae, back to top"
          onClick={(e) => {
            e.preventDefault();
            setOpen(false);
            scrollToTop();
          }}
        >
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/mark.png" alt="" width={34} height={34} aria-hidden="true" />
          Divae
        </a>

        <nav className="lp-nav" aria-label="Primary">
          {NAV_ITEMS.map((n) => (
            <a
              key={n.id}
              href={`#${n.id}`}
              className={active === n.id ? "active" : ""}
              aria-current={active === n.id ? "true" : undefined}
              onClick={(e) => {
                e.preventDefault();
                go(n.id);
              }}
            >
              {n.label}
            </a>
          ))}
        </nav>

        <div className="lp-actions">
          <button className="btn lp-cta-sm" onClick={onGetStarted} disabled={busy}>
            Get Started
          </button>
          <button
            type="button"
            className="lp-burger"
            aria-label={open ? "Close menu" : "Open menu"}
            aria-expanded={open}
            aria-controls="lp-menu"
            onClick={() => setOpen((o) => !o)}
          >
            {open ? <IconClose /> : <IconMenu />}
          </button>
        </div>
      </div>

      <div id="lp-menu" className="lp-menu" hidden={!open}>
        <nav aria-label="Mobile">
          {NAV_ITEMS.map((n) => (
            <a
              key={n.id}
              href={`#${n.id}`}
              onClick={(e) => {
                e.preventDefault();
                go(n.id);
              }}
            >
              {n.label}
            </a>
          ))}
        </nav>
      </div>
    </header>
  );
}
