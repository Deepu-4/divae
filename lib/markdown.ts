/**
 * A tiny, safe formatter for Divae's replies. It only changes HOW text is shown
 * (paragraph breaks, **bold**, *italic*, lists, links). It never changes the
 * words. Nothing here produces HTML: the component turns these parts into
 * normal React elements, so nothing a reply contains can run as code.
 */
export type Inline =
  | { t: "text"; v: string }
  | { t: "bold"; v: Inline[] }
  | { t: "italic"; v: string }
  | { t: "link"; v: string; href: string }
  | { t: "br" };

export type Block =
  | { t: "p"; v: Inline[] }
  | { t: "ul"; v: Inline[][] }
  | { t: "ol"; v: Inline[][] };

const TOKEN = /\*\*(?!\s)([^\n]+?)(?<!\s)\*\*|\*(?![\s*])([^*\n]+?)(?<![\s*])\*|(https?:\/\/[^\s<]*[^\s<.,;:!?)\]'"])/g;

export function parseInline(text: string): Inline[] {
  const out: Inline[] = [];
  let last = 0;
  for (const m of text.matchAll(TOKEN)) {
    const i = m.index ?? 0;
    if (i > last) out.push({ t: "text", v: text.slice(last, i) });
    if (m[1] !== undefined) out.push({ t: "bold", v: parseInline(m[1]) });
    else if (m[2] !== undefined) out.push({ t: "italic", v: m[2] });
    else out.push({ t: "link", v: m[3], href: m[3] });
    last = i + m[0].length;
  }
  if (last < text.length) out.push({ t: "text", v: text.slice(last) });
  return out;
}

const BULLET = /^\s*[-*\u2022]\s+(.*)$/;
const NUMBER = /^\s*\d{1,2}[.)]\s+(.*)$/;

export function parseMessage(text: string): Block[] {
  const lines = (text || "").replace(/\r\n?/g, "\n").split("\n");
  const blocks: Block[] = [];
  let para: string[] = [];
  let list: { kind: "ul" | "ol"; items: string[] } | null = null;

  const flushPara = () => {
    if (!para.length) return;
    const inl: Inline[] = [];
    para.forEach((ln, idx) => {
      if (idx) inl.push({ t: "br" });
      inl.push(...parseInline(ln.trim()));
    });
    blocks.push({ t: "p", v: inl });
    para = [];
  };
  const flushList = () => {
    if (!list) return;
    blocks.push({ t: list.kind, v: list.items.map((x) => parseInline(x.trim())) });
    list = null;
  };

  for (const raw of lines) {
    if (!raw.trim()) {
      flushPara();
      flushList();
      continue;
    }
    const b = BULLET.exec(raw);
    const n = b ? null : NUMBER.exec(raw);
    const hit = b || n;
    if (hit) {
      flushPara();
      const kind = b ? "ul" : "ol";
      if (list && list.kind !== kind) flushList();
      if (!list) list = { kind, items: [] };
      list.items.push(hit[1]);
    } else {
      flushList();
      para.push(raw);
    }
  }
  flushPara();
  flushList();
  return blocks;
}

/** Plain text for reading aloud: the same words, without the formatting marks. */
export function stripMarkdown(text: string): string {
  return (text || "")
    .replace(/\*\*(?!\s)([^\n]+?)(?<!\s)\*\*/g, "$1")
    .replace(/\*(?![\s*])([^*\n]+?)(?<![\s*])\*/g, "$1")
    .replace(/^\s*[-*\u2022]\s+/gm, "")
    .replace(/^\s*\d{1,2}[.)]\s+/gm, "");
}
