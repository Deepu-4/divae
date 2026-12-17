import posthog from "posthog-js";

/**
 * Product analytics. Rules:
 *  - Never send what she wrote, what DIVAE said, or any memory text.
 *  - People are identified only by their random account id (no name, no email).
 *  - If the PostHog key is missing, everything here quietly does nothing.
 */

let ready = false;

export function initAnalytics(): void {
  if (ready || typeof window === "undefined") return;
  const key = process.env.NEXT_PUBLIC_POSTHOG_KEY;
  if (!key) return;
  try {
    posthog.init(key, {
      api_host: process.env.NEXT_PUBLIC_POSTHOG_HOST || "https://us.i.posthog.com",
      persistence: "localStorage",
      capture_pageview: false,
      capture_pageleave: false,
      autocapture: false,
      disable_session_recording: true,
      person_profiles: "identified_only",
      respect_dnt: true,
    });
    ready = true;
  } catch {
    ready = false;
  }
}

export type EventName =
  | "Landing Viewed"
  | "Sign In Clicked"
  | "Signed In"
  | "Onboarding Completed"
  | "Memory Choice Made"
  | "Chat Started"
  | "First Message Sent"
  | "Message Sent"
  | "Reply Received"
  | "Safety Shown"
  | "Chat Ended"
  | "Feedback Submitted"
  | "Plans Viewed"
  | "Subscribe Clicked"
  | "Subscription Activated"
  | "Subscription Cancelled"
  | "Payment Failed"
  | "Topup Clicked"
  | "Limit Reached"
  | "Memory Forgotten"
  | "History Deleted"
  | "Account Deleted"
  | "Return Visit";

type Props = Record<string, string | number | boolean | null | undefined>;

export function track(event: EventName, props?: Props): void {
  if (!ready) return;
  try {
    posthog.capture(event, props);
  } catch {
    /* analytics must never break the app */
  }
}

export function identify(userId: string): void {
  if (!ready || !userId) return;
  try {
    posthog.identify(userId);
  } catch {
    /* ignore */
  }
}

export function resetAnalytics(): void {
  if (!ready) return;
  try {
    posthog.reset();
  } catch {
    /* ignore */
  }
}
