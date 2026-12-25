// Find in thread: which passages of a thread have the words, and where in each
// one. A passage is one block of a reply (a paragraph, a list item, a code box),
// or a whole message of yours. Kept free of React so node can test it.
import { DRAWN_ON_MAC, parseMarkdown, plainPreview, type Block } from './markdown.ts';
import { withoutVideoPaths } from './uploads.ts';
import { splitLinks } from './web-links.ts';

type Said = { seq: number; role: 'user' | 'assistant'; text: string };
export type Range = [start: number, end: number];
// One place to jump to: a message, and which of its passages.
export type Stop = { seq: number; block: number };
export type FindIndex = { seq: number; blocks: string[] }[];

// Lower case, no accents, straight quotes and plain spaces, always one character
// for one, so a place in the folded text is the same place in the real one.
export function fold(text: string): string {
  let out = '';
  for (let i = 0; i < text.length; i++) {
    const c = text[i];
    if (c >= 'a' && c <= 'z') out += c;
    else if (c === '\u2019' || c === '\u2018') out += "'";
    else if (c === '\u201C' || c === '\u201D') out += '"';
    else if (/\s/.test(c)) out += ' ';
    else {
      const low = c.toLowerCase().normalize('NFD')[0];
      out += low ?? c;
    }
  }
  return out;
}

// Your own message, with its links to threads as they show ("#title") and its web addresses.
export function userParts(text: string): { text: string; threadId?: string; href?: string }[] {
  return withoutVideoPaths(text)
    .split(/(\[[^\]\n]+\]\(thread:[\w-]+\))/g)
    .filter(Boolean)
    .flatMap((part) => {
      const link = /^\[([^\]]+)\]\(thread:([\w-]+)\)$/.exec(part);
      return link ? { text: `#${link[1]}`, threadId: link[2] } : splitLinks(part);
    });
}

// The words a passage shows. Empty for what a phone doesn't show as words.
function blockText(b: Block): string {
  if ('spans' in b) return b.spans.map((s) => s.text).join('');
  if (b.type === 'code') return DRAWN_ON_MAC[b.lang] ? '' : b.text;
  return '';
}

// Read once per set of messages, so typing only looks through text that's ready. Newest first.
export function findIndex(messages: Said[]): FindIndex {
  return [...messages]
    .sort((a, b) => b.seq - a.seq)
    .map((m) => ({ seq: m.seq, blocks: m.role === 'user' ? [fold(userParts(m.text).map((p) => p.text).join(''))] : parseMarkdown(m.text).map((b) => fold(blockText(b))) }));
}

const wordsOf = (query: string) => [...new Set(fold(query).split(' ').filter(Boolean))];

function stopsWith(index: FindIndex, terms: string[]): Stop[] {
  const out: Stop[] = [];
  for (const m of index) {
    for (let block = m.blocks.length - 1; block >= 0; block--) {
      if (terms.every((t) => m.blocks[block].includes(t))) out.push({ seq: m.seq, block });
    }
  }
  return out;
}

// The passages with exactly what was typed, newest first. With none, the ones
// that have every word somewhere. `terms` is what to mark in them.
export function findStops(index: FindIndex, query: string): { terms: string[]; stops: Stop[] } {
  const phrase = fold(query).trim();
  if (!phrase) return { terms: [], stops: [] };
  const exact = stopsWith(index, [phrase]);
  const words = wordsOf(phrase);
  if (exact.length || words.length < 2) return { terms: [phrase], stops: exact };
  return { terms: words, stops: stopsWith(index, words) };
}

// Where the terms are in a text, in order, with touching ones joined.
export function findRanges(text: string, terms: string[]): Range[] {
  if (!terms.length) return [];
  const folded = fold(text);
  const all: Range[] = [];
  for (const t of terms) {
    for (let at = folded.indexOf(t); at >= 0; at = folded.indexOf(t, at + t.length)) all.push([at, at + t.length]);
  }
  all.sort((a, b) => a[0] - b[0]);
  const out: Range[] = [];
  for (const r of all) {
    const last = out[out.length - 1];
    if (last && r[0] <= last[1]) last[1] = Math.max(last[1], r[1]);
    else out.push(r);
  }
  return out;
}

// One piece of a longer text, cut where the marks start and stop. `from` is where the piece begins.
export function cutMarks(piece: string, from: number, ranges: Range[]): { text: string; hit: boolean }[] {
  const out: { text: string; hit: boolean }[] = [];
  let at = 0;
  for (const [start, end] of ranges) {
    const a = Math.max(start - from, at);
    const b = Math.min(end - from, piece.length);
    if (b <= a) continue;
    if (a > at) out.push({ text: piece.slice(at, a), hit: false });
    out.push({ text: piece.slice(a, b), hit: true });
    at = b;
  }
  if (at < piece.length || !out.length) out.push({ text: piece.slice(at), hit: false });
  return out;
}

type Listed = { threadId: string; runnerId: string; title: string; preview: string; projects?: { id: string }[] };

const hasWords = (text: string, query: string) => {
  const folded = fold(text);
  return wordsOf(query).every((w) => folded.includes(w));
};
export const titleHas = (thread: { title: string }, query: string) => hasWords(thread.title, query);

// Find in a project: its threads whose title or last reply has the words, then
// the ones the backend's search found by anything said in them.
export function findInProject<T extends Listed>(threads: T[], searched: T[], project: { id: string; runnerId: string }, query: string): T[] {
  if (!query.trim()) return [];
  const here = threads.filter((t) => hasWords(`${t.title} ${plainPreview(t.preview)}`, query));
  const said = searched.filter((t) => t.runnerId === project.runnerId && t.projects?.some((p) => p.id === project.id));
  return [...new Map([...here, ...said].map((t) => [t.threadId, t])).values()];
}
