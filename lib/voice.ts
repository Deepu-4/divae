/**
 * Picks the most natural-sounding female voice on her device for the chosen language.
 * Browsers do not say whether a voice is female, so we go by well-known voice names.
 * If nothing female is known, we fall back to any voice in the language. Never throws.
 */

export interface VoiceLike {
  name: string;
  lang: string;
  localService?: boolean;
}

const FEMALE_HINTS = [
  "female", "woman", "zira", "samantha", "susan", "hazel", "karen", "moira", "tessa", "serena", "fiona", "victoria",
  "allison", "ava", "joanna", "kendra", "kimberly", "salli", "heera", "kalpana", "veena", "priya", "neerja", "swara",
  "lekha", "aditi", "raveena", "shruti", "sangeeta", "pallavi", "heami", "google uk english female",
  "google us english", "google हिन्दी", "google hindi",
];

const MALE_HINTS = [
  "male", "david", "mark", "james", "george", "alex", "daniel", "fred", "ravi", "hemant", "prabhat", "rishi",
  "madhur", "prabhas", "guy", "ryan", "brian", "matthew", "rocko",
];

function hasWord(name: string, hints: string[]): boolean {
  const n = name.toLowerCase();
  return hints.some((h) => {
    if (h === "male") return /(^|[^a-z])male([^a-z]|$)/.test(n);
    return n.includes(h);
  });
}

export function scoreVoice(v: VoiceLike): number {
  const name = (v.name || "").toLowerCase();
  let s = 0;
  if (/(^|[^a-z])female([^a-z]|$)/.test(name) || name.includes("woman")) s += 6;
  else if (hasWord(name, MALE_HINTS)) s -= 6;
  if (hasWord(name, FEMALE_HINTS)) s += 4;
  if (/natural|neural|online|premium|enhanced/.test(name)) s += 2;
  if (v.localService) s += 1;
  return s;
}

export function pickVoice<T extends VoiceLike>(voices: T[], lang: string): T | null {
  const prefix = (lang || "en").slice(0, 2).toLowerCase();
  const sameLang = voices.filter((v) => (v.lang || "").toLowerCase().startsWith(prefix));
  if (!sameLang.length) return null;
  const exact = sameLang.filter((v) => (v.lang || "").toLowerCase().replace("_", "-") === lang.toLowerCase());
  const pool = exact.length ? exact : sameLang;
  let best = pool[0];
  let bestScore = scoreVoice(best);
  for (const v of pool.slice(1)) {
    const sc = scoreVoice(v);
    if (sc > bestScore) {
      best = v;
      bestScore = sc;
    }
  }
  return best;
}
