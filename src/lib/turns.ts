// A thread as turns: your message, one "Worked for 2m 13s" line that holds the
// work, then the reply. Ported from Threadbear's web/src/turns.ts, which reads
// the agent's steps too. The phone's live feed has only words, so the steps
// load when the line is opened, and where the two could differ this shows a
// message rather than hiding it. Kept free of React so node can test it.
import type { Step, ThreadMessage } from './api';

export type Fold = {
  kind: 'fold';
  key: string;
  // The work is the rows between these two, neither included. No `before` means up to now.
  after: number;
  before?: number;
  // The words in it, oldest first, and the messages on show outside it.
  said: ThreadMessage[];
  shown: number[];
  live: boolean;
  // When a turn still going began, and how long a finished one took.
  startedAt?: string;
  ms?: number;
};
export type Item = { kind: 'message'; key: string; m: ThreadMessage } | Fold;

const message = (m: ThreadMessage): Item => ({ kind: 'message', key: String(m.seq), m });

// A turn starts at a message from you, a schedule or another agent. One the
// runner sent (a restart, a finished job) joins the turn before it.
const startsTurn = (m: ThreadMessage) => m.role === 'user' && m.origin !== 'runner';

// Newest first in and out, for the thread's upside down list.
export function turnItems(newestFirst: ThreadMessage[], running: boolean): Item[] {
  const turns: ThreadMessage[][] = [];
  for (let i = newestFirst.length - 1; i >= 0; i--) {
    const m = newestFirst[i];
    if (startsTurn(m) || !turns.length) turns.push([]);
    turns[turns.length - 1].push(m);
  }
  const out: Item[] = [];
  turns.forEach((turn, i) => {
    const starter = startsTurn(turn[0]) ? turn[0] : undefined;
    const body = starter ? turn.slice(1) : turn;
    const live = running && i === turns.length - 1;
    if (starter) out.push(message(starter));
    const replies = replyIndexes(body);
    // Nothing said back: there's no reply for the work to sit above.
    if (!live && !replies.length) {
      out.push(...body.map(message));
      return;
    }
    const keep = new Set(replies);
    // A plan is what you approve, and an email or message that woke the thread is someone's words.
    body.forEach((m, j) => {
      if (m.plan || (m.role === 'user' && m.reply)) keep.add(j);
    });
    const said = body.filter((_, j) => !keep.has(j));
    const shown = body.filter((_, j) => keep.has(j));
    // With your message not loaded yet, only the words show there was any work.
    if (starter || said.length) {
      const woke = body.some((m, j) => j > 0 && startsNext(body, j));
      const took = starter && replies.length ? Date.parse(body[replies[replies.length - 1]].at) - Date.parse(starter.at) : NaN;
      out.push({
        kind: 'fold',
        key: `work-${starter?.seq ?? 'first'}`,
        after: starter?.seq ?? body[0].seq - 1,
        before: turns[i + 1]?.[0].seq,
        said,
        shown: shown.map((m) => m.seq),
        live,
        // Once it has slept and woken, the time since your message isn't time worked.
        ...(live && starter && !woke ? { startedAt: starter.at } : {}),
        ...(!live && Number.isFinite(took) ? { ms: Math.max(0, took) } : {}),
      });
    }
    out.push(...shown.map(message));
  });
  return out.reverse();
}

// Whether the runner or the agent itself started a new turn at this message.
const startsNext = (body: ThreadMessage[], j: number) => body[j].role === 'user' || (body[j].turn !== undefined && body[j].turn !== body[j - 1].turn);

// Which messages are the replies. Each turn inside the stretch has its own, so
// one that a finished job woke up doesn't fold away the answer before it. A
// summary covers the turns before it, unless it came from a wake-up.
function replyIndexes(body: ThreadMessage[]): number[] {
  const starts = body.flatMap((_, j) => (j === 0 || startsNext(body, j) ? [j] : []));
  const parts = starts.map((start, k) => [start, starts[k + 1] ?? body.length]);
  let from = 0;
  parts.forEach(([a, b], k) => {
    const wakeUp = a > 0 && body[a].role !== 'user';
    if (!wakeUp && body.slice(a, b).some((m) => m.role === 'assistant' && m.summary)) from = k;
  });
  return parts.slice(from).flatMap(([a, b]) => {
    const words: number[] = [];
    for (let j = a; j < b; j++) if (body[j].role === 'assistant') words.push(j);
    const summary = words.findLastIndex((j) => body[j].summary);
    if (summary < 0) return words.slice(-1);
    // The longer answer a summary was made from stays on show with it.
    const full = summary > 0 && body[words[summary - 1]].text.length > body[words[summary]].text.length;
    return words.slice(full ? summary - 1 : summary);
  });
}

// Whether this item is, or holds, a message.
export function itemHas(item: Item, seq: number): boolean {
  return item.kind === 'message' ? item.m.seq === seq : item.said.some((m) => m.seq === seq);
}

// "Worked for 2m 13s", as the Mac says it.
export function foldTitle(live: boolean, ms?: number): string {
  const word = live ? 'Working' : 'Worked';
  return ms === undefined || ms < 1000 ? word : `${word} for ${duration(ms)}`;
}

export function duration(ms: number): string {
  const s = Math.floor(ms / 1000);
  if (s < 60) return `${s}s`;
  if (s < 3600) return s % 60 === 0 ? `${s / 60}m` : `${Math.floor(s / 60)}m ${s % 60}s`;
  const m = Math.floor((s % 3600) / 60);
  return m === 0 ? `${Math.floor(s / 3600)}h` : `${Math.floor(s / 3600)}h ${m}m`;
}

// ---- The steps in an opened line.

export type WorkRow = ThreadMessage | Step;
type Page = { messages: WorkRow[]; hasMore: boolean };
// Rows held so far, oldest first. `more` says the backend has older ones.
export type Held = { rows: WorkRow[]; more: boolean };

// Adds the newest page as it changes. If so much happened while the phone was
// away that the page no longer reaches what's held, the held rows go: a gap
// would read as if nothing happened in it.
export function addNewest(held: Held | undefined, page: Page): Held {
  const last = held?.rows[held.rows.length - 1];
  const first = page.messages[0];
  if (!held || !last || !first) return first || !held ? { rows: page.messages, more: page.hasMore } : held;
  if (page.hasMore && first.seq > last.seq) return { rows: page.messages, more: true };
  return { rows: join(held.rows, page.messages), more: held.rows[0].seq <= first.seq ? held.more : page.hasMore };
}

export function addOlder(held: Held, page: Page): Held {
  return { rows: join(page.messages, held.rows), more: page.hasMore && page.messages.length > 0 };
}

const join = (a: WorkRow[], b: WorkRow[]) => [...new Map([...a, ...b].map((m) => [m.seq, m])).values()].sort((x, y) => x.seq - y.seq);

export type WorkLine = { kind: 'said'; m: ThreadMessage } | { kind: 'steps'; key: number; steps: Step[] };

// What an opened line shows, oldest first, and whether there's more above it.
// `find` is a message being looked for: the words from it on show even when
// the steps around them haven't been loaded.
export function workLines(fold: Fold, held: Held | undefined, find?: number): { lines: WorkLine[]; more: boolean } {
  const { after, before = Infinity } = fold;
  const hidden = new Set(fold.shown);
  const floor = held?.rows.length ? held.rows[0].seq : Infinity;
  const from = Math.min(floor, find ?? Infinity);
  const rows = join(held?.rows ?? [], fold.said.filter((m) => m.seq >= from)).filter((m) => m.seq > after && m.seq < before && !hidden.has(m.seq));
  const lines: WorkLine[] = [];
  for (const m of rows) {
    const last = lines[lines.length - 1];
    if (m.role !== 'tool') lines.push({ kind: 'said', m });
    else if (last?.kind === 'steps') last.steps.push(m);
    else lines.push({ kind: 'steps', key: m.seq, steps: [m] });
  }
  return { lines, more: Boolean(held?.more && floor > after + 1) };
}

// The iPhone icon for a step, by the kind its Mac gives it.
export function stepIcon(kind?: string) {
  switch (kind) {
    case 'command':
      return 'terminal';
    case 'read':
      return 'doc.text';
    case 'edit':
    case 'write':
      return 'pencil.line';
    case 'search':
      return 'magnifyingglass';
    case 'web':
      return 'globe';
    case 'image':
      return 'photo';
    default:
      return 'wrench.and.screwdriver';
  }
}
