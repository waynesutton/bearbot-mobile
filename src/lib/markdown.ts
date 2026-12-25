// A small Markdown reader for agent replies: headings, lists, quotes, code,
// bold, italic and links. Kept free of React so node can test it. Anything it
// doesn't know (tables, HTML) stays as plain text.
import { splitLinks, trimAddress, webAddress } from './web-links.ts';

// image: the address of a picture written mid-sentence; text is its caption.
export type Span = { text: string; bold?: boolean; italic?: boolean; code?: boolean; href?: string; file?: string; image?: string };

export type Block =
  | { type: 'heading'; level: 1 | 2 | 3; spans: Span[] }
  | { type: 'para'; spans: Span[] }
  // marker is "•" for a bullet or "3." for a numbered item. depth counts nesting from 0.
  | { type: 'item'; marker: string; depth: number; spans: Span[] }
  | { type: 'quote'; spans: Span[] }
  | { type: 'code'; lang: string; text: string }
  | { type: 'print'; id: string }
  // A picture on a line of its own. src is as the agent wrote it.
  | { type: 'image'; alt: string; src: string }
  | { type: 'rule' };

// Sketches and diagrams an agent draws for the Mac app. A phone can't draw
// them, so it says what's there instead of dumping the source.
export const DRAWN_ON_MAC: Record<string, string> = { html: 'Sketch', mermaid: 'Diagram', slack: '', email: '', draft: '' };

export function markdownPath(value: string): string | undefined {
  if (/^(?!file:\/\/\/)[a-z][\w+.-]*:|^\/\//i.test(value)) return;
  try {
    const path = decodeURIComponent(value.replace(/^file:\/\//i, '').split(/[?#]/)[0]);
    if (path.length <= 1024 && !/[\x00-\x1f]/.test(path) && /\.(md|markdown)(?::\d+(?::\d+)?)?$/i.test(path)) {
      return path.replace(/:\d+(?::\d+)?$/, '');
    }
  } catch { return; }
}

const INLINE = /(`[^`\n]+`)|(\*\*[^*\n]+?\*\*)|(\[[^\]\n]+\]\([^)\n]+\))|(\*[^*\s][^*\n]*?\*)|(\bhttps?:\/\/[^\s<>)\]]+)|(?:^|\s)((?:[~./\w-]+)\.(?:md|markdown))(?=$|[\s,;!?)。]|\.(?:\s|$))/gi;

// ![caption](address), ![caption](<address with spaces>), with or without a "title".
const IMAGE = /!\[([^\]\n]*)\]\((?:<([^>\n]+)>|([^)\n]+?))(?:\s+"[^"\n]*")?\)/g;

// Pictures first, so the link rule below doesn't leave a stray "!" behind.
export function parseInline(text: string): Span[] {
  const out: Span[] = [];
  let last = 0;
  for (const m of text.matchAll(IMAGE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(...parseText(text.slice(last, at)));
    out.push({ text: m[1] || 'Picture', image: (m[2] ?? m[3]).trim() });
    last = at + m[0].length;
  }
  if (last < text.length) out.push(...parseText(text.slice(last)));
  return out;
}

function parseText(text: string): Span[] {
  const out: Span[] = [];
  let last = 0;
  for (const m of text.matchAll(INLINE)) {
    const at = m.index ?? 0;
    if (at > last) out.push(...splitLinks(text.slice(last, at)));
    let s = m[0];
    if (m[1]) {
      const label = s.slice(1, -1);
      const file = markdownPath(label);
      const href = file ? undefined : webAddress(label);
      out.push({ text: label, code: true, ...(file ? { file } : {}), ...(href ? { href } : {}) });
    // A link or code inside bold keeps working as one.
    } else if (m[2]) out.push(...parseText(s.slice(2, -2)).map((span) => ({ ...span, bold: true })));
    else if (m[3]) {
      const close = s.indexOf('](');
      const to = s.slice(close + 2, -1);
      const file = markdownPath(to);
      const href = /^https?:\/\//i.test(to) ? to : webAddress(to);
      out.push(file ? { text: s.slice(1, close), file } : href ? { text: s.slice(1, close), href } : { text: s.slice(1, close) });
    } else if (m[4]) out.push(...parseText(s.slice(1, -1)).map((span) => ({ ...span, italic: true })));
    else if (m[6]) {
      if (s !== m[6]) out.push({ text: s[0] });
      out.push({ text: m[6], file: markdownPath(m[6]) });
    }
    else {
      s = trimAddress(s);
      out.push({ text: s, href: s });
    }
    last = at + s.length;
  }
  if (last < text.length) out.push(...splitLinks(text.slice(last)));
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

    const fence = /^\s*(`{3,}|~{3,})\s*([\w-]*)\s*(\S*)/.exec(line);
    if (fence) {
      flush();
      const body: string[] = [];
      // An unclosed fence (a reply still streaming) runs to the end.
      const end = new RegExp('^\\s*' + fence[1][0] + '{' + fence[1].length + ',}\\s*$');
      for (i++; i < lines.length && !end.test(lines[i]); i++) body.push(lines[i]);
      const lang = fence[2].toLowerCase();
      const text = body.join('\n');
      const id = fence[3] || text.trim().split(/\s+/)[0];
      if ((lang === 'print' || lang === 'page') && /^pg_[a-z0-9_]{1,77}$/.test(id)) {
        blocks.push({ type: 'print', id });
      } else blocks.push({ type: 'code', lang, text });
      continue;
    }
    if (!line.trim()) {
      flush();
      continue;
    }
    const picture = new RegExp('^\\s*' + IMAGE.source + '\\s*$').exec(line);
    if (picture) {
      flush();
      blocks.push({ type: 'image', alt: picture[1], src: (picture[2] ?? picture[3]).trim() });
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

// Keep the words in reading order, including code indentation and named link destinations.
// Cards and embedded media have no text body to put on the clipboard.
export function replyText(blocks: Block[]): string {
  let result = '';
  let previous: Block['type'] | undefined;
  for (const block of blocks) {
    let words = '';
    if ('spans' in block) {
      words = block.spans.map(({ text, href }) =>
        href && href !== text && href !== `https://${text}` ? `${text} (${href})` : text,
      ).join('');
      if (block.type === 'item') words = `${'  '.repeat(block.depth)}${block.marker} ${words}`;
    } else if (block.type === 'code' && !DRAWN_ON_MAC[block.lang]) {
      words = block.text;
    } else if (block.type === 'image') {
      words = block.alt;
    }
    if (!words) continue;
    if (result) result += previous === 'item' && block.type === 'item' ? '\n' : '\n\n';
    result += words;
    previous = block.type;
  }
  return result;
}
