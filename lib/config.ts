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

// "Our Team" section on the public landing page. To add or change a person, edit
// this list. A photo is optional: save it in public/team/ (for example
// public/team/deepthi.jpg) and add  photo: "/team/deepthi.jpg"  to that person.
export const TEAM_MEMBERS: {
  name: string;
  role: string;
  credentials?: string;
  bio?: string;
  photo?: string;
  links?: { label: string; url: string }[];
}[] = [
  {
    name: "B Lakshmi Deepthi",
    role: "Founder",
    photo: "/team/deepthi.jpg",
    bio: "B Lakshmi Deepthi is a professional with over 12 years of experience in technology, customer experience and leading teams. Over the years she has seen how often women carry emotional stress, responsibilities and unspoken feelings without anyone they can comfortably talk to. She built Divae on a simple belief: every woman deserves a safe, judgment-free space where she feels heard, understood and supported, and never alone.",
    links: [{ label: "LinkedIn", url: "https://www.linkedin.com/in/deepthi-boyanapalli" }],
  },
  {
    name: "Beulah Pradeep",
    role: "Counseling Psychologist",
    photo: "/team/beulah.jpg",
    credentials: "M.A. (Psychology), M.Ed",
    bio: "Beulah is a psychologist and therapy practitioner. She hosts the YouTube channel \u201cLet Her Speak with Beulah\u201d.",
    links: [{ label: "Watch on YouTube", url: "https://www.youtube.com/@LetHerspeakwithBeulah" }],
  },
];
export const PROJECT_URL = "https://github.com/Deepu-4/divae";

// Shown in the red-flag safety card, after the helplines.
export const PSYCHOLOGIST = {
  name: "Beulah Pradeep",
  qualification: "M.A. (Psychology), M.Ed",
  email: "beulah.pradeep7477@gmail.com",
};

// Public contact details, shown in "Contact & Support" and in the privacy policy.
// The phone is shown as an Indian number (+91). Change both lines if that is not right.
export const CONTACT = {
  email: "divaesupport@gmail.com",
  phoneDisplay: "+91 96522 52221",
  phoneHref: "+919652252221",
};
