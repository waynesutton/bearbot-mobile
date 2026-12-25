import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ProjectRow, ThreadRow } from './api.ts';
import { activityLabel } from './activity.ts';
import { nextNeedsYou } from './thread-menu.ts';
import { homeGroups, projectStarKey } from './home-groups.ts';

const projects = ['a', 'b'].map(runnerId => ({
  id: 'atlas', runnerId, title: 'Atlas', archived: false, threadCount: 1, updatedAt: '',
})) satisfies ProjectRow[];

function thread(threadId: string, changes: Partial<ThreadRow> = {}): ThreadRow {
  return {
    threadId, runnerId: 'a', title: threadId, status: 'done', needsYou: false,
    unread: false, preview: '', lastActivityAt: '', lastActivityMs: 0, view: 'inbox',
    projects: [{ id: 'atlas', title: 'Atlas' }], ...changes,
  };
}

test('a thread can be starred and running without starring its project', () => {
  const result = homeGroups(projects, [thread('map', { status: 'running', starredAt: '2026-01-01' })],
    ['project:b:atlas']);
  assert.deepEqual(result.Starred.map(i => i.key), ['project:b:atlas', 'thread:map']);
  assert.deepEqual(result.Running.map(i => i.key), ['thread:map']);
});

test('sleeping stars remain visible, archived threads leave Starred and Running', () => {
  const result = homeGroups([], [
    thread('sleep', { view: 'hibernating', starredAt: '2026-01-01' }),
    thread('old', { view: 'den', starredAt: '2026-01-03', status: 'running' }),
    thread('new', { starredAt: '2026-01-02' }),
  ], []);
  assert.deepEqual(result.Starred.map(i => i.key), ['thread:new', 'thread:sleep']);
  assert.deepEqual(result.Running, []);
});

test('creating from Stars waits for the named project on the creating runner', () => {
  const setup = thread('setup', { runnerId: 'b' });
  assert.equal(projectStarKey(setup, 'Harbor'), undefined);
  setup.projects?.push({ id: 'new', title: 'Harbor' });
  assert.equal(projectStarKey(setup, 'Harbor'), 'project:b:new');
});

test('missing and archived projects do not appear in Stars', () => {
  const result = homeGroups([{ ...projects[0], archived: true }], [], ['project:a:atlas', 'project:b:atlas']);
  assert.deepEqual(result.Starred, []);
});

test('Running keeps idle jobs and work reported by older runners until they finish', () => {
  const rows = [
    thread('upload', { status: 'idle', waitState: 'job', view: 'hibernating' }),
    thread('build', { status: 'idle', working: 'Building' }),
    thread('other', { waitState: 'onThreads' }),
    thread('sleep', { waitState: 'hibernating' }),
    thread('done', { status: 'idle', waitState: 'done' }),
    thread('old', { archivedAt: 'yesterday', working: 'Building' }),
  ];
  assert.deepEqual(homeGroups([], rows, []).Running.map(i => i.title), ['upload', 'build', 'other']);
});

test('activity uses the runner description, then the wait reason, and clears on completion', () => {
  assert.equal(activityLabel(thread('a', { waitState: 'job', working: 'Waiting for upload' })), 'Waiting for upload');
  assert.equal(activityLabel(thread('a', { waitState: 'job', working: ' ' })), 'Waiting for a background job');
  assert.equal(activityLabel(thread('a', { status: 'idle', waitState: 'done' })), undefined);
});

test('Next needs you follows inbox order and wraps without selecting the current thread', () => {
  const rows = [thread('a', { needsYou: true, starredAt: 'today' }), thread('b'), thread('c', { needsYou: true })];
  assert.equal(nextNeedsYou(rows, 'a')?.threadId, 'c');
  assert.equal(nextNeedsYou(rows, 'c')?.threadId, 'a');
  assert.equal(nextNeedsYou(rows, 'b')?.threadId, 'a');
  assert.equal(nextNeedsYou([], 'a'), undefined);
});

test('Next needs you skips sleeping and archived threads even if starred', () => {
  const rows = [
    thread('a', { needsYou: true }),
    thread('b', { needsYou: true, view: 'hibernating' }),
    thread('c', { needsYou: true, view: 'den' }),
    thread('d', { needsYou: true, starredAt: 'today', snoozedUntilRestart: true }),
    thread('e', { needsYou: true, waitState: 'hibernating' }),
  ];
  assert.equal(nextNeedsYou(rows, 'a'), undefined);
});
