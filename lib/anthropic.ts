import type { ChatTurn } from "./messages";

const DEFAULT_MODEL = "claude-haiku-5-5";

export function getModel(): string {
  const m = (process.env.ANTHROPIC_MODEL || "").trim();
  return m || DEFAULT_MODEL;
}

export class AiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** Calls the Anthropic Messages API. Throws AiError on any failure. */
export async function callClaude(opts: {
  system: string;
  turns: ChatTurn[];
  maxTokens: number;
  timeoutMs: number;
}): Promise<string> {
  const key = (process.env.ANTHROPIC_API_KEY || "").trim();
  if (!key) throw new AiError("AI key is not set", 500);
  if (!opts.turns.length) throw new AiError("No messages to answer", 400);

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), opts.timeoutMs);
  try {
    const res = await fetch("https://api.anthropic.com/v1/messages", {
      method: "POST",
      headers: {
        "content-type": "application/json",
        "x-api-key": key,
        "anthropic-version": "2023-06-01",
      },
      body: JSON.stringify({
        model: getModel(),
        max_tokens: opts.maxTokens,
        system: opts.system,
        messages: opts.turns,
      }),
      signal: controller.signal,
    });
    if (!res.ok) {
      throw new AiError(`AI service returned ${res.status}`, res.status);
    }
    const data = (await res.json()) as { content?: { type: string; text?: string }[] };
    const text = (data.content || [])
      .filter((b) => b && b.type === "text" && typeof b.text === "string")
      .map((b) => b.text as string)
      .join("")
      .trim();
    if (!text) throw new AiError("AI returned an empty reply", 502);
    return text;
  } catch (e) {
    if (e instanceof AiError) throw e;
    if (e instanceof Error && e.name === "AbortError") throw new AiError("AI timed out", 504);
    throw new AiError("Could not reach the AI service", 502);
  } finally {
    clearTimeout(timer);
  }
}
