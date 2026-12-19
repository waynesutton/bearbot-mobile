import { test } from 'node:test';
import assert from 'node:assert/strict';
import { dueLabel, groupTasks, newTaskId, orderedColumns, ymd } from './tasks.ts';
import type { Task } from './api.ts';

const columns = [
  { id: 'backlog', name: 'Backlog', status: 'backlog' as const },
  { id: 'todo', name: 'Building', status: 'todo' as const },
  { id: 'old', name: 'Old', status: 'todo' as const, archived: true },
  { id: 'done', name: 'Done', status: 'done' as const },
];

function task(id: string, over: Partial<Task>): Task {
  return { id, title: id, notes: '', status: 'todo', project: null, position: 0, createdAt: 0, updatedAt: 0, ...over };
}

test('columns follow the saved order and skip archived ones', () => {
  const prefs = { columns, boardColumnOrder: ['backlog', 'todo', 'done'], sectionOrder: ['todo', 'done', 'backlog'] };
  assert.deepEqual(orderedColumns(prefs, 'board').map((c) => c.id), ['backlog', 'todo', 'done']);
  assert.deepEqual(orderedColumns(prefs, 'list').map((c) => c.id), ['todo', 'done', 'backlog']);
});

test('a column missing from the order goes last', () => {
  assert.deepEqual(orderedColumns({ columns, boardColumnOrder: ['done'] }, 'board').map((c) => c.id), ['done', 'backlog', 'todo']);
});

test('tasks group by column, in position order', () => {
  const groups = groupTasks([task('b', { columnId: 'todo', position: 2 }), task('a', { columnId: 'todo', position: 1 }), task('c', { status: 'done' })], orderedColumns({ columns }, 'board'));
  assert.deepEqual(groups.map((g) => g.tasks.map((t) => t.id)), [[], ['a', 'b'], ['c']]);
});

test('a task in a column that is not drawn goes by its status', () => {
  const groups = groupTasks([task('x', { columnId: 'old', status: 'todo' })], orderedColumns({ columns }, 'board'));
  assert.deepEqual(groups[1].tasks.map((t) => t.id), ['x']);
});

test('due labels', () => {
  const today = new Date(2026, 11, 18);
  assert.equal(ymd(today), '2026-12-18');
  assert.deepEqual(dueLabel('2026-12-18', today), { text: 'Today', late: false });
  assert.deepEqual(dueLabel('2026-12-19', today), { text: 'Tomorrow', late: false });
  assert.deepEqual(dueLabel('2026-12-10', today), { text: 'Dec 10', late: true });
  assert.deepEqual(dueLabel('2027-01-05', today), { text: 'Jan 5, 2027', late: false });
});

test('a new task id is one the backend accepts', () => {
  assert.match(newTaskId(), /^[\w-]{1,100}$/);
});
