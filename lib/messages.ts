import { MAX_HISTORY_FOR_MODEL, MAX_MESSAGE_CHARS } from "./config";

export interface ChatTurn {
  role: "user" | "assistant";
  content: string;
}

/**
 * Cleans a conversation before it is sent to the AI. The AI service needs:
 *  - turns that alternate user / assistant,
 *  - the first turn to be from the user,
 *  - no empty turns.
 * Consecutive turns from the same side are merged (this also handles the
 * "she sent several quick messages" case). Safety-only turns are removed by the
 * caller before this runs.
 */
export function normalizeTurns(input: ChatTurn[]): ChatTurn[] {
  const out: ChatTurn[] = [];
  for (const t of input) {
    if (!t || (t.role !== "user" && t.role !== "assistant")) continue;
    const content = typeof t.content === "string" ? t.content.trim().slice(0, MAX_MESSAGE_CHARS * 2) : "";
    if (!content) continue;
    const last = out[out.length - 1];
    if (last && last.role === t.role) {
      last.content = `${last.content}\n${content}`;
    } else {
      out.push({ role: t.role, content });
    }
  }
  // Must start with a user turn.
  while (out.length && out[0].role !== "user") out.shift();

  // Keep only the most recent turns, but still start with a user turn.
  let trimmed = out.length > MAX_HISTORY_FOR_MODEL ? out.slice(out.length - MAX_HISTORY_FOR_MODEL) : out;
  while (trimmed.length && trimmed[0].role !== "user") trimmed = trimmed.slice(1);
  return trimmed;
}

/** Returns a short chat title from her first message. */
export function makeTitle(text: string): string {
  const clean = (text || "").replace(/\s+/g, " ").trim();
  if (!clean) return "New chat";
  if (clean.length <= 40) return clean;
  const cut = clean.slice(0, 40);
  const lastSpace = cut.lastIndexOf(" ");
  return (lastSpace > 20 ? cut.slice(0, lastSpace) : cut) + "…";
}

/** Pulls up to 3 short memory facts out of the AI's JSON answer. Never throws. */
export function parseMemoryFacts(raw: string): string[] {
  if (!raw) return [];
  try {
    const start = raw.indexOf("[");
    const end = raw.lastIndexOf("]");
    if (start === -1 || end <= start) return [];
    const arr = JSON.parse(raw.slice(start, end + 1));
    if (!Array.isArray(arr)) return [];
    const facts: string[] = [];
    for (const item of arr) {
      if (typeof item !== "string") continue;
      const f = item.replace(/\s+/g, " ").trim();
      if (f.length < 4 || f.length > 300) continue;
      if (!facts.includes(f)) facts.push(f);
      if (facts.length >= 3) break;
    }
    return facts;
  } catch {
    return [];
  }
}

export function normalizeForCompare(s: string): string {
  return s.toLowerCase().replace(/[^\p{L}\p{N}\s]/gu, "").replace(/\s+/g, " ").trim();
}
