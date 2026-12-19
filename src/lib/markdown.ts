// A small Markdown reader for agent replies: headings, lists, quotes, code,
// bold, italic and links. Kept free of React so node can test it. Anything it
// doesn't know (tables, HTML) stays as plain text.

export type Span = { text: string; bold?: boolean; italic?: boolean; code?: boolean; href?: string };

export type Block =
  | { type: 'heading'; level: 1 | 2 | 3; spans: Span[] }
  | { type: 'para'; spans: Span[] }
  // marker is "•" for a bullet or "3." for a numbered item. depth counts nesting from 0.
  | { type: 'item'; marker: string; depth: number; spans: Span[] }
  | { type: 'quote'; spans: Span[] }
  | { type: 'code'; lang: string; text: string }
  | { type: 'rule' };

const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+?\*\*)|(\[[^\]\n]+\]\([^)\n]+\))|(\*[^*\s][^*\n]*?\*)|(\bhttps?:\/\/[^\s<>)\]]+)/g;

export function parseInline(text: string): Span[] {
  const out: Span[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push({ text: text.slice(last, at) });
    const s = m[0];
    if (m[1]) out.push({ text: s.slice(1, -1), code: true });
    else if (m[2]) out.push({ text: s.slice(2, -2), bold: true });
    else if (m[3]) {
      const close = s.indexOf('](');
      const href = s.slice(close + 2, -1);
      // Only web links open on a phone. Others (files, threads) show as their words.
      out.push(/^https?:\/\//i.test(href) ? { text: s.slice(1, close), href } : { text: s.slice(1, close) });
    } else if (m[4]) out.push({ text: s.slice(1, -1), italic: true });
    else out.push({ text: s, href: s });
    last = at + s.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}

export function parseMarkdown(source: string): Block[] {
  const lines = source.replace(/\r\n/g, '\n').split('\n');
  const blocks: Block[] = [];
  let para: string[] = [];
  const flush = () => {
    if (para.length) blocks.push({ type: 'para', spans: parseInline(para.join('\n')) });
    para = [];
  };

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    const fence = /^\s*```\s*([\w-]*)/.exec(line);
    if (fence) {
      flush();
      const body: string[] = [];
      // An unclosed fence (a reply still streaming) runs to the end.
      for (i++; i < lines.length && !/^\s*```\s*$/.test(lines[i]); i++) body.push(lines[i]);
      blocks.push({ type: 'code', lang: fence[1].toLowerCase(), text: body.join('\n') });
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    const heading = /^(#{1,6})\s+(.*)$/.exec(line);
    if (heading) {
      flush();
      blocks.push({ type: 'heading', level: Math.min(heading[1].length, 3) as 1 | 2 | 3, spans: parseInline(heading[2].replace(/\s+#+\s*$/, '')) });
      continue;
    }
    if (/^\s*([-*_])(\s*\1){2,}\s*$/.test(line)) {
      flush();
      blocks.push({ type: 'rule' });
      continue;
    }
    const item = /^(\s*)([-*+]|\d{1,3}[.)])\s+(.*)$/.exec(line);
    if (item) {
      flush();
      const bullet = /^[-*+]$/.test(item[2]);
      blocks.push({ type: 'item', marker: bullet ? '•' : `${parseInt(item[2], 10)}.`, depth: Math.min(Math.floor(item[1].length / 2), 3), spans: parseInline(item[3]) });
      continue;
    }
    const quote = /^\s*>\s?(.*)$/.exec(line);
    if (quote) {
      flush();
      const prev = blocks[blocks.length - 1];
      // Lines of one quote join into one block.
      if (prev?.type === 'quote' && i > 0 && /^\s*>/.test(lines[i - 1])) prev.spans.push({ text: '\n' }, ...parseInline(quote[1]));
      else blocks.push({ type: 'quote', spans: parseInline(quote[1]) });
      continue;
    }
    // A line under a list item, indented, carries that item on.
    const prev = blocks[blocks.length - 1];
    if (!para.length && prev?.type === 'item' && /^\s{2,}\S/.test(line) && lines[i - 1]?.trim()) {
      prev.spans.push({ text: ' ' }, ...parseInline(line.trim()));
      continue;
    }
    para.push(line);
  }
  flush();
  return blocks;
}

// One line of plain words for a list preview: no symbols, no code blocks.
export function plainPreview(source: string): string {
  return source
    .replace(/```[\s\S]*?(```|$)/g, ' ')
    .replace(/!?\[([^\]\n]*)\]\([^)\n]*\)/g, '$1')
    .replace(/^\s{0,3}(#{1,6}|>|[-*+]|\d{1,3}[.)])\s+/gm, '')
    .replace(/(\*\*|__|`)/g, '')
    .replace(/\s+/g, ' ')
    .trim();
}
