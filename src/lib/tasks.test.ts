import { test } from 'node:test';
import assert from 'node:assert/strict';
import { addDays, boardColumns, columnOf, dueLabel, groupTasks, listColumns, placeIn, tasksRunner, ymd } from './tasks.ts';
import type { RunnerRow, Task, TaskBoard } from './api.ts';

const board: TaskBoard = {
  defaultView: 'board',
  order: ['backlog', 'shaping', 'building', 'done', 'paused'],
  columns: [
    { id: 'backlog', name: 'Backlog', state: 'todo', list: 'Backlog' },
    { id: 'shaping', name: 'Shaping', state: 'doing', list: 'Shaping' },
    { id: 'building', name: 'Building', state: 'todo' },
    { id: 'old', name: 'Old', state: 'todo', list: 'Old', archived: true },
    { id: 'done', name: 'Done', state: 'done' },
    { id: 'paused', name: 'Paused', state: 'waiting', list: 'Paused' },
  ],
};

function task(id: string, over: Partial<Task>): Task {
  return { id, number: 1, projectId: 'unfiled', type: 'task', title: id, state: 'todo', order: 1, by: 'you', rev: 1, createdAt: '', updatedAt: '', ...over };
}

test('board columns follow the saved order and skip archived ones', () => {
  assert.deepEqual(boardColumns(board).map((c) => c.id), ['backlog', 'shaping', 'building', 'done', 'paused']);
});

test('the list puts active work first and closed work last', () => {
  assert.deepEqual(listColumns(board).map((c) => c.id), ['shaping', 'backlog', 'building', 'paused', 'done']);
});

test('a task goes to the column with its state and list', () => {
  const columns = boardColumns(board);
  assert.equal(columnOf({ state: 'todo', list: 'backlog ' }, columns), 'backlog');
  assert.equal(columnOf({ state: 'todo' }, columns), 'building');
  // An unknown list falls to the plain column of its state.
  assert.equal(columnOf({ state: 'todo', list: 'Old' }, columns), 'building');
  // No plain column for doing, so the first doing column takes it.
  assert.equal(columnOf({ state: 'doing' }, columns), 'shaping');
  // No column for dropped at all, so Building takes it.
  assert.equal(columnOf({ state: 'dropped' }, columns), 'building');
});

test('open tasks keep their order and closed ones are newest first', () => {
  const groups = groupTasks(
    [task('b', { order: 2 }), task('a', { order: 1 }), task('old', { state: 'done', closedAt: '2026-12-01' }), task('new', { state: 'done', closedAt: '2026-12-10' })],
    boardColumns(board),
  );
  assert.deepEqual(groups.find((g) => g.column.id === 'building')?.tasks.map((t) => t.id), ['a', 'b']);
  assert.deepEqual(groups.find((g) => g.column.id === 'done')?.tasks.map((t) => t.id), ['new', 'old']);
});

test('tasks come from the main Mac when it has Tasks on', () => {
  const r = (runnerId: string, over: Partial<RunnerRow>): RunnerRow => ({ runnerId, name: runnerId, version: '', lastSeenAt: '', draining: false, ...over });
  assert.equal(tasksRunner([r('a', { taskWorkspace: true }), r('b', { taskWorkspace: true, main: true })])?.runnerId, 'b');
  assert.equal(tasksRunner([r('a', { main: true }), r('b', { taskWorkspace: true })])?.runnerId, 'b');
  assert.equal(tasksRunner([r('a', {})]), undefined);
});

test('due labels', () => {
  const today = new Date(2026, 11, 18);
  assert.equal(ymd(today), '2026-12-18');
  assert.deepEqual(dueLabel('2026-12-18', today), { text: 'Today', late: false });
  assert.deepEqual(dueLabel('2026-12-19T09:00', today), { text: 'Tomorrow', late: false });
  assert.deepEqual(dueLabel('2026-12-10', today), { text: 'Dec 10', late: true });
  assert.deepEqual(dueLabel('2027-01-05', today), { text: 'Jan 5, 2027', late: false });
});

test('moving into a column sets its state and list, and a move lands back in that column', () => {
  const columns = boardColumns(board);
  for (const column of columns) {
    const place = placeIn(column);
    assert.equal(columnOf({ state: place.state, list: place.list ?? undefined }, columns), column.id);
  }
  assert.deepEqual(placeIn(columns[2]), { state: 'todo', list: null });
  assert.equal(ymd(addDays(new Date(2026, 11, 31), 1)), '2027-01-01');
});
