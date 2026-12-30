import { memo, useState, type ReactNode } from "react";
import { Check, Copy } from "lucide-react";

function isSafeUrl(raw: string): boolean {
  try {
    const parsed = new URL(raw, "https://remot-app.vercel.app");
    return parsed.protocol === "https:" || parsed.protocol === "http:" || parsed.protocol === "mailto:";
  } catch {
    return false;
  }
}

function CodeBlock({ language, code }: { language: string; code: string }) {
  const [copied, setCopied] = useState(false);

  const handleCopy = async () => {
    try {
      await navigator.clipboard.writeText(code);
    } catch {
      const ta = document.createElement("textarea");
      ta.value = code;
      ta.style.position = "fixed";
      ta.style.opacity = "0";
      document.body.appendChild(ta);
      ta.select();
      document.execCommand("copy");
      document.body.removeChild(ta);
    }
    setCopied(true);
    window.setTimeout(() => setCopied(false), 1500);
  };

  return (
    <div className="my-2.5 overflow-hidden rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)]">
      <div className="flex items-center justify-between gap-2 border-b border-[var(--t-divider)] bg-[var(--t-surface-hover)] px-3 py-1.5">
        <span className="font-mono text-[10px] font-bold uppercase tracking-wider text-[var(--t-muted)]">
          {language || "code"}
        </span>
        <button
          type="button"
          onClick={() => void handleCopy()}
          className="inline-flex items-center gap-1 rounded-full px-2 py-0.5 text-[10px] font-bold text-[var(--t-ink)] hover:bg-[var(--t-surface)] cursor-pointer"
        >
          {copied ? <Check className="h-3 w-3 text-emerald-500" /> : <Copy className="h-3 w-3" />}
          {copied ? "Copied" : "Copy"}
        </button>
      </div>
      <pre className="overflow-x-auto smooth-scroll p-3 text-[12px] leading-relaxed font-mono text-[var(--t-ink)]">
        <code>{code}</code>
      </pre>
    </div>
  );
}

function renderInline(text: string, keyPrefix: string): ReactNode[] {
  const nodes: ReactNode[] = [];
  const pattern =
    /(`[^`]+`)|(\[[^\]]+\]\([^)\s]+\))|(\*\*\*[^*]+\*\*\*)|(\*\*[^*]+\*\*)|(__[^_]+__)|(~~[^~]+~~)|(\*[^*\n]+\*)|(_[^_\n]+_)/g;

  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let idx = 0;

  while ((match = pattern.exec(text)) !== null) {
    if (match.index > lastIndex) {
      nodes.push(text.slice(lastIndex, match.index));
    }

    const token = match[0];
    const key = `${keyPrefix}-${idx++}`;

    if (match[1]) {
      nodes.push(
        <code key={key} className="md-inline-code">
          {token.slice(1, -1)}
        </code>
      );
    } else if (match[2]) {
      const linkMatch = /^\[([^\]]+)\]\(([^)\s]+)\)$/.exec(token);
      if (linkMatch) {
        const label = linkMatch[1];
        const href = linkMatch[2];
        if (isSafeUrl(href)) {
          nodes.push(
            <a
              key={key}
              href={href}
              target="_blank"
              rel="noopener noreferrer"
              className="md-link"
            >
              {renderInline(label, `${key}-lbl`)}
            </a>
          );
        } else {
          nodes.push(label);
        }
      } else {
        nodes.push(token);
      }
    } else if (match[3]) {
      nodes.push(
        <strong key={key}>
          <em>{renderInline(token.slice(3, -3), `${key}-bi`)}</em>
        </strong>
      );
    } else if (match[4] || match[5]) {
      nodes.push(
        <strong key={key} className="font-bold text-[var(--t-ink)]">
          {renderInline(token.slice(2, -2), `${key}-b`)}
        </strong>
      );
    } else if (match[6]) {
      nodes.push(
        <del key={key} className="opacity-70">
          {renderInline(token.slice(2, -2), `${key}-s`)}
        </del>
      );
    } else if (match[7] || match[8]) {
      nodes.push(
        <em key={key} className="italic">
          {renderInline(token.slice(1, -1), `${key}-i`)}
        </em>
      );
    } else {
      nodes.push(token);
    }

    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < text.length) {
    nodes.push(text.slice(lastIndex));
  }

  return nodes;
}

function splitTableRow(line: string): string[] {
  let clean = line.trim();
  if (clean.startsWith("|")) clean = clean.slice(1);
  if (clean.endsWith("|")) clean = clean.slice(0, -1);
  return clean.split("|").map((cell) => cell.trim());
}

function isTableSeparator(line: string): boolean {
  const cells = splitTableRow(line);
  return cells.length > 0 && cells.every((c) => /^:?-{2,}:?$/.test(c));
}

function getColumnAlignments(line: string): Array<"left" | "center" | "right"> {
  return splitTableRow(line).map((c) => {
    const left = c.startsWith(":");
    const right = c.endsWith(":");
    if (left && right) return "center";
    if (right) return "right";
    return "left";
  });
}

function isHeading(line: string): boolean {
  return /^#{1,4}\s+/.test(line);
}

function isHr(line: string): boolean {
  return /^(?:[-*_]\s*){3,}$/.test(line.trim());
}

function isUnorderedItem(line: string): boolean {
  return /^\s*[-*+]\s+/.test(line);
}

function isOrderedItem(line: string): boolean {
  return /^\s*\d+[.)]\s+/.test(line);
}

function parseList(
  lines: string[],
  startIdx: number,
  ordered: boolean,
  blockKey: string
): { node: ReactNode; nextIdx: number } {
  const items: Array<{ text: string; subItems: string[]; subOrdered: boolean }> = [];
  let i = startIdx;
  const baseIndent = (lines[i].match(/^(\s*)/)?.[1].length ?? 0);

  while (i < lines.length) {
    const line = lines[i];
    if (!line.trim()) break;
    const indent = line.match(/^(\s*)/)?.[1].length ?? 0;
    const matchesUl = isUnorderedItem(line);
    const matchesOl = isOrderedItem(line);

    if (!matchesUl && !matchesOl) break;

    if (indent > baseIndent && items.length > 0) {
      const cleaned = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "");
      const last = items[items.length - 1];
      if (last.subItems.length === 0) last.subOrdered = matchesOl;
      last.subItems.push(cleaned);
      i++;
      continue;
    }

    if ((ordered && !matchesOl) || (!ordered && !matchesUl)) break;

    const cleaned = line.replace(/^\s*(?:[-*+]|\d+[.)])\s+/, "");
    items.push({ text: cleaned, subItems: [], subOrdered: false });
    i++;
  }

  const ListTag = ordered ? "ol" : "ul";
  const listClass = ordered ? "list-decimal pl-5 my-2 space-y-1" : "list-disc pl-5 my-2 space-y-1";

  return {
    nextIdx: i,
    node: (
      <ListTag key={blockKey} className={listClass}>
        {items.map((item, idx) => (
          <li key={`${blockKey}-li-${idx}`} className="leading-relaxed">
            {renderInline(item.text, `${blockKey}-li-${idx}`)}
            {item.subItems.length > 0 &&
              (item.subOrdered ? (
                <ol className="list-decimal pl-5 mt-1 space-y-0.5">
                  {item.subItems.map((sub, sIdx) => (
                    <li key={`${blockKey}-sub-${idx}-${sIdx}`}>
                      {renderInline(sub, `${blockKey}-sub-${idx}-${sIdx}`)}
                    </li>
                  ))}
                </ol>
              ) : (
                <ul className="list-disc pl-5 mt-1 space-y-0.5">
                  {item.subItems.map((sub, sIdx) => (
                    <li key={`${blockKey}-sub-${idx}-${sIdx}`}>
                      {renderInline(sub, `${blockKey}-sub-${idx}-${sIdx}`)}
                    </li>
                  ))}
                </ul>
              ))}
          </li>
        ))}
      </ListTag>
    ),
  };
}

export const MarkdownMessage = memo(function MarkdownMessage({ content }: { content: string }) {
  const lines = content.replace(/\r\n/g, "\n").split("\n");
  const blocks: ReactNode[] = [];
  let i = 0;
  let blockIdx = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    const key = `md-${blockIdx++}`;

    // Fenced code block
    const fenceMatch = /^```([\w+-]*)\s*$/.exec(trimmed);
    if (fenceMatch) {
      const lang = fenceMatch[1] ?? "";
      const codeLines: string[] = [];
      i++;
      while (i < lines.length && !/^```\s*$/.test(lines[i].trim())) {
        codeLines.push(lines[i]);
        i++;
      }
      if (i < lines.length) i++;
      blocks.push(<CodeBlock key={key} language={lang} code={codeLines.join("\n")} />);
      continue;
    }

    // Horizontal rule
    if (isHr(line)) {
      blocks.push(<hr key={key} className="my-3 border-[var(--t-border)]" />);
      i++;
      continue;
    }

    // Heading
    const headingMatch = /^(#{1,4})\s+(.+)$/.exec(trimmed);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const text = headingMatch[2].replace(/\s+#+$/, "");
      if (level === 1) {
        blocks.push(
          <h1 key={key} className="text-[16px] font-bold tracking-tight mt-3 mb-1.5 text-[var(--t-ink)]">
            {renderInline(text, key)}
          </h1>
        );
      } else if (level === 2) {
        blocks.push(
          <h2 key={key} className="text-[15px] font-bold tracking-tight mt-3 mb-1 text-[var(--t-ink)]">
            {renderInline(text, key)}
          </h2>
        );
      } else if (level === 3) {
        blocks.push(
          <h3 key={key} className="text-[14px] font-bold mt-2.5 mb-1 text-[var(--t-ink)]">
            {renderInline(text, key)}
          </h3>
        );
      } else {
        blocks.push(
          <h4 key={key} className="text-[13px] font-bold mt-2 mb-0.5 text-[var(--t-ink)]">
            {renderInline(text, key)}
          </h4>
        );
      }
      i++;
      continue;
    }

    // GFM Table
    if (
      line.includes("|") &&
      i + 1 < lines.length &&
      lines[i + 1].includes("|") &&
      isTableSeparator(lines[i + 1])
    ) {
      const headers = splitTableRow(line);
      const alignments = getColumnAlignments(lines[i + 1]);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim() && lines[i].includes("|")) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }

      blocks.push(
        <div
          key={key}
          className="my-2.5 overflow-x-auto smooth-scroll rounded-xl border border-[var(--t-border)] bg-[var(--t-surface)]"
        >
          <table className="w-full border-collapse text-[12px]">
            <thead>
              <tr className="bg-[var(--t-surface-hover)] border-b border-[var(--t-border)]">
                {headers.map((h, colIdx) => (
                  <th
                    key={`${key}-th-${colIdx}`}
                    className="px-3 py-2 font-bold text-[var(--t-ink)] whitespace-nowrap"
                    style={{ textAlign: alignments[colIdx] ?? "left" }}
                  >
                    {renderInline(h, `${key}-th-${colIdx}`)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody className="divide-y divide-[var(--t-divider)]">
              {rows.map((row, rIdx) => (
                <tr key={`${key}-tr-${rIdx}`}>
                  {headers.map((_, colIdx) => (
                    <td
                      key={`${key}-td-${rIdx}-${colIdx}`}
                      className="px-3 py-2 text-[var(--t-ink)] tabular-nums whitespace-nowrap"
                      style={{ textAlign: alignments[colIdx] ?? "left" }}
                    >
                      {renderInline(row[colIdx] ?? "", `${key}-td-${rIdx}-${colIdx}`)}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Blockquote
    if (/^\s*>\s?/.test(line)) {
      const quoteLines: string[] = [];
      while (i < lines.length && /^\s*>\s?/.test(lines[i])) {
        quoteLines.push(lines[i].replace(/^\s*>\s?/, ""));
        i++;
      }
      blocks.push(
        <blockquote
          key={key}
          className="my-2 border-l-2 border-[var(--t-primary)] pl-3 text-[var(--t-muted)] italic space-y-1"
        >
          {quoteLines.map((ql, qIdx) => (
            <p key={`${key}-q-${qIdx}`}>{renderInline(ql, `${key}-q-${qIdx}`)}</p>
          ))}
        </blockquote>
      );
      continue;
    }

    // Lists
    if (isUnorderedItem(line)) {
      const parsed = parseList(lines, i, false, key);
      blocks.push(parsed.node);
      i = parsed.nextIdx;
      continue;
    }
    if (isOrderedItem(line)) {
      const parsed = parseList(lines, i, true, key);
      blocks.push(parsed.node);
      i = parsed.nextIdx;
      continue;
    }

    // Paragraph
    const paraLines: string[] = [];
    while (
      i < lines.length &&
      lines[i].trim() &&
      !/^```/.test(lines[i].trim()) &&
      !isHeading(lines[i]) &&
      !isHr(lines[i]) &&
      !isUnorderedItem(lines[i]) &&
      !isOrderedItem(lines[i]) &&
      !/^\s*>\s?/.test(lines[i]) &&
      !(
        lines[i].includes("|") &&
        i + 1 < lines.length &&
        lines[i + 1].includes("|") &&
        isTableSeparator(lines[i + 1])
      )
    ) {
      paraLines.push(lines[i]);
      i++;
    }

    blocks.push(
      <p key={key} className="my-1.5 leading-relaxed first:mt-0 last:mb-0">
        {paraLines.map((pl, pIdx) => (
          <span key={`${key}-pl-${pIdx}`}>
            {pIdx > 0 && <br />}
            {renderInline(pl, `${key}-pl-${pIdx}`)}
          </span>
        ))}
      </p>
    );
  }

  return <div className="md-prose text-[13.5px] leading-relaxed">{blocks}</div>;
});
