import mixpanel from "mixpanel-browser";

/**
 * Product analytics. Rules:
 *  - Never send what she wrote, what DIVAE said, or any memory text.
 *  - People are identified only by their random account id (no name, no email).
 *  - If the Mixpanel token is missing, everything here quietly does nothing.
 */

let ready = false;

export function initAnalytics(): void {
  if (ready || typeof window === "undefined") return;
  const token = process.env.NEXT_PUBLIC_MIXPANEL_TOKEN;
  if (!token) return;
  try {
    mixpanel.init(token, {
      persistence: "localStorage",
      track_pageview: false,
      ip: false,
      autocapture: false,
      ignore_dnt: false,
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
  | "Limit Reached"
  | "Memory Forgotten"
  | "History Deleted"
  | "Account Deleted"
  | "Return Visit";

type Props = Record<string, string | number | boolean | null | undefined>;

export function track(event: EventName, props?: Props): void {
  if (!ready) return;
  try {
    mixpanel.track(event, props);
  } catch {
    /* analytics must never break the app */
  }
}

export function identify(userId: string): void {
  if (!ready || !userId) return;
  try {
    mixpanel.identify(userId);
  } catch {
    /* ignore */
  }
}

export function resetAnalytics(): void {
  if (!ready) return;
  try {
    mixpanel.reset();
  } catch {
    /* ignore */
  }
}
