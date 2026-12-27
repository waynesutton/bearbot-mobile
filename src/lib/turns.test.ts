import assert from 'node:assert/strict';
import test from 'node:test';
import type { Step, ThreadMessage } from './api.ts';
import { addNewest, addOlder, duration, foldTitle, itemHas, stepIcon, turnItems, workLines, type Fold, type Item } from './turns.ts';

const at = (s: number) => new Date(Date.UTC(2026, 0, 1) + s * 1000).toISOString();
const msg = (seq: number, role: 'user' | 'assistant', more: Partial<ThreadMessage> = {}): ThreadMessage => ({ seq, role, text: `m${seq}`, at: at(seq), turn: 'a', ...more });
const step = (seq: number, toolKind = 'command'): Step => ({ seq, role: 'tool', text: `s${seq}`, toolKind, at: at(seq) });
// Oldest first in and out here, so the cases read the way a thread does.
const items = (rows: ThreadMessage[], running = false) => turnItems([...rows].reverse(), running).reverse();
const shape = (all: Item[]) => all.map((i) => (i.kind === 'message' ? i.m.seq : `[${i.said.map((m) => m.seq)}]`));
const foldOf = (all: Item[]) => all.find((i): i is Fold => i.kind === 'fold')!;

test('a finished turn is your message, its work and the reply', () => {
  const all = items([msg(1, 'user'), msg(3, 'assistant'), msg(6, 'assistant'), msg(9, 'assistant')]);
  assert.deepEqual(shape(all), [1, '[3,6]', 9]);
  assert.deepEqual({ ...foldOf(all), said: 0 }, { kind: 'fold', key: 'work-1', after: 1, before: undefined, said: 0, shown: [9], live: false, ms: 8000 });
});

test('each turn has its own line, and its steps stop at your next message', () => {
  const all = items([msg(1, 'user'), msg(4, 'assistant'), msg(10, 'user', { turn: 'b' }), msg(12, 'assistant', { turn: 'b' }), msg(15, 'assistant', { turn: 'b' })]);
  assert.deepEqual(shape(all), [1, '[]', 4, 10, '[12]', 15]);
  assert.equal(foldOf(all).before, 10);
});

test('a turn still going keeps the latest words out and counts from your message', () => {
  const rows = [msg(1, 'user'), msg(3, 'assistant'), msg(6, 'assistant')];
  const all = items(rows, true);
  assert.deepEqual(shape(all), [1, '[3]', 6]);
  assert.equal(foldOf(all).live, true);
  assert.equal(foldOf(all).startedAt, at(1));
  // Finishing only changes the words on the line, so an open one stays open.
  assert.equal(foldOf(all).key, foldOf(items(rows)).key);
  // It's there before the agent has said a thing.
  assert.deepEqual(shape(items([msg(1, 'user')], true)), [1, '[]']);
});

test('nothing said back means no line', () => {
  assert.deepEqual(shape(items([msg(1, 'user'), msg(2, 'user', { turn: 'b' }), msg(5, 'assistant', { turn: 'b' })])), [1, 2, '[]', 5]);
  assert.deepEqual(items([]), []);
});

test('a turn a finished job woke up keeps the answer before it', () => {
  const rows = [msg(1, 'user'), msg(3, 'assistant'), msg(5, 'assistant'), msg(8, 'assistant', { turn: 'b' }), msg(9, 'assistant', { turn: 'b' })];
  assert.deepEqual(shape(items(rows)), [1, '[3,8]', 5, 9]);
  // The hours asleep aren't time worked.
  assert.equal(foldOf(items(rows, true)).startedAt, undefined);
});

test('a message from the runner goes in with the work, one that brings an email stays out', () => {
  const runner = { origin: 'runner', turn: 'b' };
  assert.deepEqual(shape(items([msg(1, 'user'), msg(3, 'assistant'), msg(5, 'user', runner), msg(7, 'assistant', { turn: 'b' })])), [1, '[5]', 3, 7]);
  assert.deepEqual(shape(items([msg(1, 'user'), msg(3, 'assistant'), msg(5, 'user', { ...runner, reply: { from: 'x' } }), msg(7, 'assistant', { turn: 'b' })])), [1, '[]', 3, 5, 7]);
});

test('a plan and the full answer behind a short summary stay on show', () => {
  assert.deepEqual(shape(items([msg(1, 'user'), msg(3, 'assistant', { plan: true }), msg(5, 'assistant'), msg(7, 'assistant')])), [1, '[5]', 3, 7]);
  assert.deepEqual(shape(items([msg(1, 'user'), msg(3, 'assistant'), msg(5, 'assistant', { text: 'a long answer' }), msg(6, 'assistant', { text: 'short', summary: true })])), [1, '[3]', 5, 6]);
  assert.deepEqual(shape(items([msg(1, 'user'), msg(3, 'assistant'), msg(5, 'assistant', { text: 'ok' }), msg(6, 'assistant', { text: 'longer one', summary: true })])), [1, '[3,5]', 6]);
});

test('with your message not loaded yet, the work starts at the first words held', () => {
  const all = items([msg(20, 'assistant'), msg(22, 'assistant'), msg(25, 'assistant')]);
  assert.deepEqual(shape(all), ['[20,22]', 25]);
  assert.equal(foldOf(all).after, 19);
  assert.equal(foldOf(all).ms, undefined);
  assert.deepEqual(shape(items([msg(25, 'assistant')])), [25]);
});

test('finds the item a message is in', () => {
  const [mine, work, reply] = items([msg(1, 'user'), msg(3, 'assistant'), msg(9, 'assistant')]);
  assert.deepEqual([itemHas(mine, 1), itemHas(work, 3), itemHas(work, 9), itemHas(reply, 9)], [true, true, false, true]);
});

test('an opened line groups steps between the words, without the reply or other turns', () => {
  const fold = foldOf(items([msg(1, 'user'), msg(4, 'assistant'), msg(9, 'assistant'), msg(20, 'user', { turn: 'b' })]));
  const rows = [step(0), msg(1, 'user'), step(2), step(3), msg(4, 'assistant'), step(5, 'read'), msg(9, 'assistant'), step(10), msg(20, 'user'), step(21)];
  const { lines, more } = workLines(fold, { rows, more: true });
  assert.deepEqual(lines.map((l) => (l.kind === 'said' ? l.m.seq : l.steps.map((s) => s.seq))), [[2, 3], 4, [5, 10]]);
  // Older rows exist, but none of this turn's.
  assert.equal(more, false);
});

test('words above the loaded steps wait for them, unless Find is on one', () => {
  const fold = foldOf(items([msg(1, 'user'), msg(4, 'assistant'), msg(6, 'assistant'), msg(30, 'assistant')]));
  const held = { rows: [step(20), step(21)], more: true };
  assert.deepEqual(workLines(fold, held), { lines: [{ kind: 'steps', key: 20, steps: held.rows }], more: true });
  assert.deepEqual(workLines(fold, held, 6).lines.map((l) => (l.kind === 'said' ? l.m.seq : 'steps')), [6, 'steps']);
  assert.deepEqual(workLines(fold, undefined).lines, []);
  assert.equal(workLines(fold, undefined, fold.after).lines.length, 2);
});

test('new steps add on, and a gap starts over rather than reading as nothing happened', () => {
  const first = addNewest(undefined, { messages: [step(5), step(6)], hasMore: true });
  const next = addNewest(first, { messages: [step(6), step(7)], hasMore: true });
  assert.deepEqual(next.rows.map((r) => r.seq), [5, 6, 7]);
  const older = addOlder(next, { messages: [step(1), step(2)], hasMore: false });
  assert.deepEqual([older.rows.map((r) => r.seq), older.more], [[1, 2, 5, 6, 7], false]);
  // The live page still has more above it, but that's all held already.
  assert.equal(addNewest(older, { messages: [step(7), step(8)], hasMore: true }).more, false);
  assert.deepEqual(addNewest(older, { messages: [step(90), step(91)], hasMore: true }), { rows: [step(90), step(91)], more: true });
  assert.deepEqual(addNewest(undefined, { messages: [], hasMore: false }), { rows: [], more: false });
});

test('says how long like the Mac does', () => {
  assert.equal(foldTitle(false, 614_000), 'Worked for 10m 14s');
  assert.equal(foldTitle(true, 5_000), 'Working for 5s');
  assert.deepEqual([foldTitle(false), foldTitle(true, 400)], ['Worked', 'Working']);
  assert.deepEqual([duration(60_000), duration(3_600_000), duration(3_900_000)], ['1m', '1h', '1h 5m']);
});

test('every kind of step has an icon', () => {
  assert.equal(stepIcon('command'), 'terminal');
  assert.equal(stepIcon('mcp'), stepIcon());
});
