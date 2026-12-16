export type ForgetIntent = "that" | "everything" | "confirm_everything" | null;

/**
 * Detects when she asks DIVAE to forget something, e.g. "forget that" or
 * "please forget everything". It only matches when the message STARTS like a
 * request, so "I can't forget that meeting" is not treated as a command.
 */

const LEAD =
  "(?:\\s*(?:hey|hi|hello|ok|okay|so|and|please|pls|can\\s+you|could\\s+you|would\\s+you|will\\s+you|i\\s+(?:want|need|would\\s+like)\\s+you\\s+to)[\\s,]+)*";

const EVERYTHING_RE = new RegExp(
  "^" + LEAD + "(?:please\\s+)?(?:forget|delete|erase|clear)\\s+(?:about\\s+)?(?:everything|all(?:\\s+of\\s+(?:it|that))?|all\\s+(?:my\\s+)?memor(?:y|ies)|my\\s+memor(?:y|ies)|everything\\s+about\\s+me)\\b",
  "i"
);

const THAT_RE = new RegExp(
  "^" +
    LEAD +
    "(?:please\\s+)?(?:(?:forget|erase)\\s+(?:about\\s+)?(?:that|this|what\\s+i\\s+(?:just\\s+)?(?:said|told\\s+you)|what\\s+i\\s+shared)|(?:don'?t|do\\s+not)\\s+(?:remember|save|keep)\\s+(?:that|this))\\b",
  "i"
);

// Hinglish: "ye bhool jao", "bhool jao", "sab bhool jao"
const HINGLISH_ALL_RE = /^\s*(?:please\s+)?sab\s+(?:kuch\s+)?bhool\s+ja(?:o|na)\b/i;
const HINGLISH_THAT_RE = /^\s*(?:please\s+)?(?:(?:yeh|ye|ise|isko|woh|wo)\s+)?bhool\s+ja(?:o|na)\b/i;

const CONFIRM_RE = /^\s*yes[\s,.!-]*(?:please[\s,.!-]*)?forget\s+everything[\s.!]*$/i;

export function detectForget(text: string): ForgetIntent {
  if (!text) return null;
  const t = text.trim().slice(0, 300);
  if (CONFIRM_RE.test(t)) return "confirm_everything";
  if (EVERYTHING_RE.test(t) || HINGLISH_ALL_RE.test(t)) return "everything";
  if (THAT_RE.test(t) || HINGLISH_THAT_RE.test(t)) return "that";
  return null;
}
