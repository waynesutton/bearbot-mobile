import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { ProjectRow, ThreadRow } from './api.ts';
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
