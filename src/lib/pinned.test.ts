import assert from 'node:assert/strict';
import test from 'node:test';
import type { PhoneImage, ThreadMessage } from './api.ts';
import { pinnedUnder } from './pinned.ts';
import { turnItems } from './turns.ts';

const msg = (seq: number, role: 'user' | 'assistant', more: Partial<ThreadMessage> = {}): ThreadMessage => ({ seq, role, text: `m${seq}`, at: new Date(Date.UTC(2026, 0, 1) + seq * 1000).toISOString(), turn: 'a', ...more });
const pin = (seq: number): PhoneImage => ({ seq, pinned: true, url: `https://example.com/${seq}` });
const place = (images: PhoneImage[], rows: ThreadMessage[], running = false) => [...pinnedUnder(images, turnItems([...rows].reverse(), running))].map(([seq, pins]) => [seq, pins.map((p) => p.seq)]);

test('a picture pinned during the work goes under the reply, not the words folded away', () => {
  assert.deepEqual(place([pin(4)], [msg(1, 'user'), msg(3, 'assistant'), msg(6, 'assistant'), msg(9, 'assistant')]), [[9, [4]]]);
});

test('each turn keeps its own, in the order they were pinned', () => {
  const rows = [msg(1, 'user'), msg(5, 'assistant'), msg(10, 'user', { turn: 'b' }), msg(15, 'assistant', { turn: 'b' })];
  assert.deepEqual(place([pin(2), pin(3), pin(12)], rows), [[5, [2, 3]], [15, [12]]]);
});

test('one pinned after the last words stays in its own turn', () => {
  const rows = [msg(1, 'user'), msg(5, 'assistant'), msg(10, 'user', { turn: 'b' }), msg(15, 'assistant', { turn: 'b' })];
  assert.deepEqual(place([pin(7)], rows), [[5, [7]]]);
  assert.deepEqual(place([pin(20)], rows), [[15, [20]]]);
});

test('while the agent works it sits under the newest words, then moves to the reply', () => {
  const rows = [msg(1, 'user'), msg(3, 'assistant')];
  assert.deepEqual(place([pin(4)], rows, true), [[3, [4]]]);
  assert.deepEqual(place([pin(4)], [...rows, msg(8, 'assistant')]), [[8, [4]]]);
});

test('with nothing said in its turn yet it waits, and never goes under an older reply or your message', () => {
  assert.deepEqual(place([pin(12)], [msg(1, 'user'), msg(5, 'assistant'), msg(10, 'user', { turn: 'b' })], true), []);
});

test('a finished job in the middle is part of the same turn', () => {
  const rows = [msg(1, 'user'), msg(3, 'assistant'), msg(5, 'user', { origin: 'runner', turn: 'b', reply: { from: 'x' } }), msg(9, 'assistant', { turn: 'b' })];
  assert.deepEqual(place([pin(4)], rows), [[9, [4]]]);
});

test('pictures in replies and messages are left where they are, and a flood of pins is cut', () => {
  const rows = [msg(1, 'user'), msg(50, 'assistant')];
  assert.deepEqual(place([{ seq: 50, src: '/a.png', url: 'https://example.com/a' }], rows), []);
  assert.equal(pinnedUnder(Array.from({ length: 30 }, (_, i) => pin(i + 2)), turnItems([...rows].reverse(), false)).get(50)!.length, 10);
});
