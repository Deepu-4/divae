import type { LanguageCode } from "./types";

export const APP_NAME = "Divae";
export const TAGLINE = "A little connection. A lighter heart.";
export const TAGLINE_SUB = "Your companion. Your space. Your world.";

// Display text only. The real plan rules (trial length, daily limits) live in
// supabase/schema.sql so they cannot be changed from the browser.
export const PLAN_NAME = "Divae Monthly";
export const PLAN_PRICE_LABEL = "Price to be announced";
export const TRIAL_DAYS_LABEL = 7;

export const MAX_MESSAGE_CHARS = 4000;
export const MAX_MEMORY_CHARS = 300;
export const MAX_NAME_CHARS = 80;
export const MAX_COMMENT_CHARS = 500;

// Server-side limits for what is sent to the AI.
export const MAX_HISTORY_FOR_MODEL = 30;
export const MAX_MEMORIES_IN_PROMPT = 40;
export const MAX_MEMORIES_PER_USER = 100;

// Replies wait this long after she stops typing/sending (milliseconds).
export const REPLY_DEBOUNCE_MS = 1200;
export const TYPING_IDLE_MS = 2000;

export const LANGUAGES: { code: LanguageCode; label: string; speech: string }[] = [
  { code: "en", label: "English", speech: "en-IN" },
  { code: "hi", label: "हिन्दी (Hindi)", speech: "hi-IN" },
  { code: "te", label: "తెలుగు (Telugu)", speech: "te-IN" },
  { code: "kn", label: "ಕನ್ನಡ (Kannada)", speech: "kn-IN" },
];

export const HELPLINES = {
  emergency: { name: "Emergency (police, fire, ambulance)", number: "112" },
  mental: { name: "Tele-MANAS (free, 24/7, many languages)", number: "14416" },
  women: { name: "Women Helpline", number: "181" },
};

export const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

// "Our Team" section on the public landing page. Add real people here and they
// will appear automatically, for example:
//   { name: "Asha Rao", role: "Founder & product", note: "One line about her." }
// While this list is empty the section shows a short, honest note instead.
export const TEAM_MEMBERS: { name: string; role: string; note?: string }[] = [];
export const PROJECT_URL = "https://github.com/Deepu-4/divae";
