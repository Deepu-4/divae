import type { Block, Inline } from "@/lib/markdown";
import { parseMessage } from "@/lib/markdown";

function renderInline(parts: Inline[], keyBase = ""): React.ReactNode[] {
  return parts.map((p, i) => {
    const key = `${keyBase}${i}`;
    switch (p.t) {
      case "text":
        return p.v;
      case "bold":
        return <strong key={key}>{renderInline(p.v, `${key}-`)}</strong>;
      case "italic":
        return <em key={key}>{p.v}</em>;
      case "link":
        return (
          <a key={key} href={p.href} target="_blank" rel="noopener noreferrer">
            {p.v}
          </a>
        );
      case "br":
        return <br key={key} />;
    }
  });
}

function renderBlock(b: Block, i: number) {
  if (b.t === "p") return <p key={i}>{renderInline(b.v)}</p>;
  const items = b.v.map((it, j) => <li key={j}>{renderInline(it)}</li>);
  return b.t === "ul" ? <ul key={i}>{items}</ul> : <ol key={i}>{items}</ol>;
}

/** How a Divae reply is shown: natural paragraphs, with light formatting only where the reply uses it. */
export default function MessageText({ text }: { text: string }) {
  return <div className="msg-text">{parseMessage(text).map(renderBlock)}</div>;
}
