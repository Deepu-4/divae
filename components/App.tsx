"use client";
import { useCallback, useEffect, useRef, useState } from "react";
import { getSupabase, isSupabaseConfigured } from "@/lib/supabase";
import { fetchPlan, fetchProfile, updateProfile } from "@/lib/api";
import { identify, initAnalytics, resetAnalytics, track } from "@/lib/analytics";
import type { PlanStatus, Profile } from "@/lib/types";
import type { AppCtx } from "./ctx";
import { Notice, Spinner } from "./ui";
import Welcome from "./Welcome";
import Onboarding from "./Onboarding";
import Shell from "./Shell";
import Chat from "./Chat";
import History from "./History";
import MemoryPrivacy from "./MemoryPrivacy";
import Settings from "./Settings";
import Plans from "./Plans";
import Checkout from "./Checkout";

type Status = "loading" | "signedout" | "loadingdata" | "ready" | "error" | "noconfig";

function readHash(): string {
  if (typeof window === "undefined") return "/chat";
  const h = window.location.hash.replace(/^#/, "");
  return h || "/chat";
}

export default function App() {
  const [status, setStatus] = useState<Status>("loading");
  const [authUser, setAuthUser] = useState<{ id: string; email: string } | null>(null);
  const [profile, setProfile] = useState<Profile | null>(null);
  const [plan, setPlan] = useState<PlanStatus | null>(null);
  const [route, setRoute] = useState<string>("/chat");
  const [loadError, setLoadError] = useState<string>("");
  const [authMessage, setAuthMessage] = useState<string>("");
  const [reloadTick, setReloadTick] = useState(0);
  const signedInTracked = useRef(false);

  // ---- start up: analytics, sign-in errors from Google, session ----
  useEffect(() => {
    initAnalytics();
    setRoute(readHash());
    const onHash = () => setRoute(readHash());
    window.addEventListener("hashchange", onHash);

    if (!isSupabaseConfigured()) {
      setStatus("noconfig");
      return () => window.removeEventListener("hashchange", onHash);
    }

    // If Google or Supabase sent her back with an error, show it kindly.
    try {
      const q = new URLSearchParams(window.location.search);
      const h = new URLSearchParams(window.location.hash.replace(/^#\/?/, ""));
      const err = q.get("error_description") || h.get("error_description");
      if (err) {
        setAuthMessage("Sign-in did not finish. Please try again.");
        window.history.replaceState(null, "", window.location.pathname);
      }
    } catch {
      /* ignore */
    }

    const sb = getSupabase();
    let cancelled = false;

    sb.auth.getSession().then(({ data }) => {
      if (cancelled) return;
      const u = data.session?.user;
      if (u) setAuthUser({ id: u.id, email: u.email || "" });
      else setStatus("signedout");
    }).catch(() => {
      if (!cancelled) setStatus("signedout");
    });

    // Keep this callback tiny: no other Supabase calls inside it.
    const { data: sub } = sb.auth.onAuthStateChange((_event, session) => {
      const u = session?.user;
      if (u) {
        setAuthUser((prev) => (prev && prev.id === u.id ? prev : { id: u.id, email: u.email || "" }));
      } else {
        setAuthUser(null);
        setProfile(null);
        setPlan(null);
        setStatus("signedout");
      }
    });

    return () => {
      cancelled = true;
      sub.subscription.unsubscribe();
      window.removeEventListener("hashchange", onHash);
    };
  }, []);

  // ---- once signed in: load her profile and plan ----
  const userId = authUser?.id || "";
  useEffect(() => {
    if (!userId) return;
    let cancelled = false;
    setStatus("loadingdata");
    setLoadError("");
    (async () => {
      try {
        const [p, pl] = await Promise.all([fetchProfile(userId), fetchPlan()]);
        if (cancelled) return;
        setProfile(p);
        setPlan(pl);
        setStatus("ready");

        identify(userId);
        if (!signedInTracked.current) {
          signedInTracked.current = true;
          track("Signed In", { returning: p.onboarded });
          if (p.last_seen_at) {
            const days = (Date.now() - new Date(p.last_seen_at).getTime()) / 86400000;
            if (days >= 1) track("Return Visit", { days_away: Math.floor(days) });
          }
        }
        // Remember when she was last here (the screen keeps the old value for this visit).
        getSupabase()
          .from("profiles")
          .update({ last_seen_at: new Date().toISOString() })
          .eq("id", userId)
          .then(() => undefined, () => undefined);
      } catch (e) {
        if (cancelled) return;
        console.error(e);
        setLoadError("We couldn't open your account just now. Please refresh the page and try again.");
        setStatus("error");
      }
    })();
    return () => {
      cancelled = true;
    };
  }, [userId, reloadTick]);

  useEffect(() => {
    if (status === "signedout") track("Landing Viewed");
  }, [status]);

  const go = useCallback((path: string) => {
    window.location.hash = path;
  }, []);

  const signOut = useCallback(async () => {
    try {
      await getSupabase().auth.signOut();
    } catch {
      /* even if this fails, clear the screen */
    }
    resetAnalytics();
    signedInTracked.current = false;
    setAuthUser(null);
    setProfile(null);
    setPlan(null);
    setStatus("signedout");
    window.location.hash = "";
  }, []);

  const saveProfile = useCallback(
    async (patch: Partial<Profile>) => {
      if (!userId) throw new Error("Not signed in");
      const updated = await updateProfile(userId, patch);
      setProfile(updated);
    },
    [userId]
  );

  const refreshPlan = useCallback(async () => {
    try {
      setPlan(await fetchPlan());
    } catch {
      /* keep the old value */
    }
  }, []);

  // ---- what to show ----
  if (status === "noconfig") {
    return (
      <main className="page">
        <div className="center center-left">
          <h1 className="brand">Divae</h1>
          <Notice kind="error">
            The app is not connected to its database yet. The site owner needs to add the Supabase keys in Vercel
            (NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY) and redeploy.
          </Notice>
        </div>
      </main>
    );
  }

  if (status === "loading" || status === "loadingdata") {
    return (
      <main className="page">
        <div className="center">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/mark.png" alt="Divae" width={72} height={72} />
          <Spinner label="Just a moment…" />
        </div>
      </main>
    );
  }

  if (status === "signedout") return <Welcome message={authMessage} />;

  if (status === "error" || !authUser || !profile) {
    return (
      <main className="page">
        <div className="center center-left">
          <h1 className="brand">Divae</h1>
          <Notice kind="error">{loadError || "We couldn't open your account just now. Please refresh the page and try again."}</Notice>
          <div className="row">
            <button className="btn" onClick={() => setReloadTick((n) => n + 1)}>
              Try again
            </button>
            <button className="btn ghost" onClick={signOut}>
              Sign out
            </button>
          </div>
        </div>
      </main>
    );
  }

  const ctx: AppCtx = {
    userId: authUser.id,
    email: authUser.email,
    profile,
    plan,
    saveProfile,
    refreshPlan,
    setPlan,
    go,
    signOut,
  };

  if (!profile.onboarded || !profile.is_adult) {
    return <Onboarding ctx={ctx} />;
  }

  const parts = route.split("/").filter(Boolean);
  const section = parts[0] || "chat";
  let page: React.ReactNode;
  switch (section) {
    case "history":
      page = <History ctx={ctx} />;
      break;
    case "memory":
      page = <MemoryPrivacy ctx={ctx} />;
      break;
    case "settings":
      page = <Settings ctx={ctx} />;
      break;
    case "plans":
      page = <Plans ctx={ctx} />;
      break;
    case "checkout":
      page = <Checkout ctx={ctx} />;
      break;
    default: {
      const chatId = parts[1] || "";
      page = <Chat key={chatId || "new"} ctx={ctx} chatId={chatId} />;
    }
  }

  return <Shell section={section} plan={plan}>{page}</Shell>;
}
