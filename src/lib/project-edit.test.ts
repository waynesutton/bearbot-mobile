import { test } from 'node:test';
import assert from 'node:assert/strict';
import { projectEdit, editRequest } from './project-edit.ts';

const base = { title: 'Demo', goals: '', state: 'Draft', notes: 'Private' };

test('renames directly and omits unrelated fields', () => {
  const edit = projectEdit(base, { ...base, title: ' My  demo ' }, { ...base, notes: 'Updated' });
  assert.equal(edit.valid, true);
  assert.equal(edit.needsAgent, false);
  assert.deepEqual(edit.patch, { title: 'My demo' });
  for (const title of [' ', ' Demo ']) assert.equal(projectEdit(base, { ...base, title }, base).valid, false);
});

test('agent request preserves cleared fields and quoted data', () => {
  const goals = '"Hello"\nMore';
  const edit = projectEdit(base, { ...base, goals, state: '' }, base);
  assert.equal(edit.needsAgent, true);
  assert.deepEqual(JSON.parse(editRequest('p_demo', edit.patch).split('\n')[1]), { project: 'p_demo', goals, state: '' });
});

test('blocks stale edits', () => {
  assert.equal(projectEdit(base, { ...base, notes: 'Local' }, { ...base, notes: 'Remote' }).valid, false);
});
