import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ProjectRow, ThreadRow } from './api.ts';
import { allThreadsLimit, mergeThreads, projectChoices, sortThreads } from './project-threads.ts';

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

test('the project a new thread was opened from is the first choice', () => {
  const project = (runnerId: string, id: string, archived = false) => ({ runnerId, id, archived }) as ProjectRow;
  const rows = [project('mini', 'a'), project('mini', 'gone', true), project('work', 'c'), project('mini', 'c'), project('mini', 'd')];
  const keys = (openedFrom: string | null) => projectChoices(rows, openedFrom).map((p) => `${p.runnerId}/${p.id}`);
  assert.deepEqual(keys('mini/c'), ['mini/c', 'mini/a', 'work/c', 'mini/d']);
  assert.deepEqual(keys(null), ['mini/a', 'work/c', 'mini/c', 'mini/d']);
  assert.deepEqual(keys('mini/gone'), keys(null));
});
