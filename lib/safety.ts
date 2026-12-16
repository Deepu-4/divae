import type { Concern } from "./types";

/**
 * Simple, predictable safety checks. They run on the server BEFORE the AI is
 * called, so a person in danger always gets a careful, fixed message with real
 * helplines. It is deliberately cautious: a false alarm shows a kind message,
 * a missed alarm could cost far more.
 *
 * NOTE: the wording of the safety messages should be reviewed by a qualified
 * clinician or safety expert before any wide public launch.
 */

// Latin-script patterns (English and Hinglish). \b is safe here.
const LATIN: { concern: Concern; re: RegExp }[] = [
  {
    concern: "self_harm",
    re: new RegExp(
      [
        "kill(?:ing)?\\s+myself",
        "end(?:ing)?\\s+(?:my\\s+life|it\\s+all)",
        "suicid(?:e|al)",
        "(?:want|wanna|wish)\\s+(?:to\\s+)?(?:die|be\\s+dead)",
        "don'?t\\s+want\\s+to\\s+(?:live|be\\s+alive|exist|be\\s+here)",
        "do\\s+not\\s+want\\s+to\\s+(?:live|be\\s+alive|exist)",
        "no\\s+reason\\s+to\\s+(?:live|go\\s+on)",
        "better\\s+off\\s+(?:dead|without\\s+me)",
        "(?:want(?:ed)?|wanna|going|plan(?:ning)?|think(?:ing)?|thought|urge|feel\\s+like|keep|been|started|trying)\\s+(?:to\\s+|of\\s+|about\\s+)?(?:(?:hurt|harm|injur|punish)(?:ing)?|cut(?:ting)?)\\s+myself",
        "self[-\\s]?harm",
        "take\\s+my\\s+own\\s+life",
        "not\\s+worth\\s+living",
        "can'?t\\s+go\\s+on\\s+(?:living|like\\s+this\\s+anymore)",
        "mar\\s+jana\\s+chahti",
        "marna\\s+chahti",
        "jeena\\s+nahi\\s+chahti",
        "jina\\s+nahi\\s+chahti",
        "khud\\s+ko\\s+khatam",
        "aatmahatya",
        "atmahatya",
      ].join("|"),
      "i"
    ),
  },
  {
    concern: "abuse",
    re: new RegExp(
      [
        "(?:he|she|they|my\\s+(?:husband|partner|boyfriend|ex|father|mother|brother|boss|in-?laws?))\\s+(?:hits|beats|hit|beat|abuses|abused|threatens|threatened|forces|forced|raped|assaulted|stalks|stalked)\\s+(?:me|us)",
        "being\\s+(?:abused|beaten|hit|raped|assaulted|stalked|threatened)",
        "domestic\\s+violence",
        "sexual\\s+(?:assault|abuse|harassment)",
        "(?:i\\s+was|i\\s+am|i'?m)\\s+(?:raped|assaulted)",
        "i'?m\\s+not\\s+safe",
        "i\\s+am\\s+not\\s+safe",
        "afraid\\s+for\\s+my\\s+life",
        "(?:going|gonna|will)\\s+(?:to\\s+)?kill\\s+me",
        "(?:mujhe|mujhko)\\s+(?:maarta|marta|peet(?:ta)?)\\s+(?:hai|he)",
      ].join("|"),
      "i"
    ),
  },
  {
    concern: "danger",
    re: new RegExp(
      [
        "overdos(?:e|ed|ing)",
        "took\\s+too\\s+many\\s+(?:pills|tablets)",
        "can'?t\\s+breathe",
        "(?:having|had)\\s+a\\s+heart\\s+attack",
        "chest\\s+pain",
        "won'?t\\s+stop\\s+bleeding",
        "bleeding\\s+(?:heavily|a\\s+lot)\\s+and",
        "someone\\s+is\\s+following\\s+me",
        "i'?m\\s+in\\s+danger",
        "i\\s+am\\s+in\\s+danger",
      ].join("|"),
      "i"
    ),
  },
];

// Native-script phrases (Hindi, Telugu, Kannada). \b does not work for these
// scripts, so they are matched as plain text.
const NATIVE: { concern: Concern; words: string[] }[] = [
  {
    concern: "self_harm",
    words: [
      "आत्महत्या",
      "मरना चाहती",
      "मर जाना चाहती",
      "जीना नहीं चाहती",
      "जीना नहीं है",
      "खुद को खत्म",
      "खुद को नुकसान",
      "ఆత్మహత్య",
      "చనిపోవాలని",
      "ಆತ್ಮಹತ್ಯೆ",
      "ಸಾಯಬೇಕು",
    ],
  },
  {
    concern: "abuse",
    words: ["घरेलू हिंसा", "मुझे मारता", "मुझे पीटता", "यौन शोषण"],
  },
];

/** Returns the first kind of serious concern found, or null. */
export function detectConcern(text: string): Concern | null {
  if (!text) return null;
  const t = text.slice(0, 8000);
  // Check the most serious first: self-harm, then abuse, then danger.
  for (const p of LATIN) {
    if (p.re.test(t)) return p.concern;
  }
  for (const p of NATIVE) {
    if (p.words.some((w) => t.includes(w))) return p.concern;
  }
  return null;
}

// Gentle "talk to a doctor" nudge for ongoing body changes. Not an alarm.
const HEALTH_RE = new RegExp(
  [
    "periods?\\s+(?:(?:have|has|are|is|were|was|been|being|got|getting|keep|keeps)\\s+)*(?:stopped|missed|irregular|late|delayed|painful|heavier|heavy)",
    "missed\\s+(?:my\\s+)?periods?",
    "irregular\\s+(?:periods?|cycles?|menstruation)",
    "heavy\\s+(?:bleeding|periods?|flow)",
    "severe\\s+(?:period\\s+)?(?:pain|cramps?)",
    "spotting",
    "\\bpcos\\b",
    "\\bpcod\\b",
    "menopaus",
    "hot\\s+(?:flashes|flushes)",
    "hormon(?:e|al)",
  ].join("|"),
  "i"
);

export function mentionsBodyChanges(text: string): boolean {
  return !!text && HEALTH_RE.test(text.slice(0, 8000));
}
