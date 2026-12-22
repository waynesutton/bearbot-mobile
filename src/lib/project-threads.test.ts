import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ThreadRow } from './api.ts';
import { allThreadsLimit, mergeThreads, sortThreads } from './project-threads.ts';

const thread = (threadId: string, lastActivityMs: number, more: Partial<ThreadRow> = {}) =>
  ({ threadId, lastActivityMs, needsYou: false, ...more }) as ThreadRow;

test('needs you comes first, then recent, then archived', () => {
  const rows = [
    thread('archived', 9, { archivedAt: '2026-12-01', needsYou: true }),
    thread('old', 1),
    thread('asleep', 5, { snoozedUntilRestart: true }),
    thread('needs', 2, { needsYou: true }),
  ];
  assert.deepEqual(sortThreads(rows).map((t) => t.threadId), ['needs', 'asleep', 'old', 'archived']);
});

test('the limit always covers the project, up to what the backend sends', () => {
  assert.equal(allThreadsLimit(0), 100);
  assert.equal(allThreadsLimit(99), 100);
  assert.equal(allThreadsLimit(100), 200);
  assert.equal(allThreadsLimit(5000), 1000);
});

test('merged lists show a thread once and skip lists still loading', () => {
  assert.deepEqual(mergeThreads([thread('a', 1)], undefined, [thread('a', 1), thread('b', 2)]).map((t) => t.threadId), ['a', 'b']);
});
