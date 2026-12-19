// Sorting tasks into board columns, and due dates. Kept free of React so node
// can test it. The column rules match Threadbear's own (convex/taskForkFields.ts).
import type { RunnerRow, Task, TaskBoard, TaskColumn } from './api';

const listKey = (list: string | undefined | null) => (list ?? '').trim().toLowerCase();

// The column a task shows in: its exact state and list, then a plain column of
// its state, then the first of its state, then the first column.
export function columnOf(task: Pick<Task, 'state' | 'list'>, columns: TaskColumn[]): string | undefined {
  const exact = columns.find((c) => c.state === task.state && listKey(c.list) === listKey(task.list));
  const plain = columns.find((c) => c.state === task.state && !c.list);
  const same = columns.find((c) => c.state === task.state);
  return (exact ?? plain ?? same ?? columns.find((c) => c.id === 'building') ?? columns[0])?.id;
}

// What moving a task into a column sets. null clears the list.
export function placeIn(column: TaskColumn): { state: Task['state']; list: string | null } {
  return { state: column.state, list: column.list ?? null };
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

// The board's columns left to right, without archived ones.
export function boardColumns(board: TaskBoard): TaskColumn[] {
  const active = board.columns.filter((c) => !c.archived);
  const rank = (c: TaskColumn) => {
    const at = board.order.indexOf(c.id);
    return at === -1 ? board.order.length + active.indexOf(c) : at;
  };
  return [...active].sort((a, b) => rank(a) - rank(b));
}

// The list reads top to bottom with active work first, then what's waiting, then what's closed.
const LIST_RANK: Record<Task['state'], number> = { doing: 0, todo: 1, waiting: 2, done: 3, dropped: 4 };

export function listColumns(board: TaskBoard): TaskColumn[] {
  return boardColumns(board)
    .map((c, i) => ({ c, i }))
    .sort((a, b) => LIST_RANK[a.c.state] - LIST_RANK[b.c.state] || a.i - b.i)
    .map((x) => x.c);
}

export type TaskGroup = { column: TaskColumn; tasks: Task[] };

// Every column with its tasks. Open work keeps its saved order; closed work is newest first.
export function groupTasks(tasks: Task[], columns: TaskColumn[]): TaskGroup[] {
  const groups = columns.map((column) => ({ column, tasks: [] as Task[] }));
  for (const task of tasks) {
    const id = columnOf(task, columns);
    groups.find((g) => g.column.id === id)?.tasks.push(task);
  }
  for (const g of groups) {
    const closed = g.column.state === 'done' || g.column.state === 'dropped';
    g.tasks.sort((a, b) => (closed ? (b.closedAt ?? b.updatedAt).localeCompare(a.closedAt ?? a.updatedAt) : a.order - b.order || a.number - b.number));
  }
  return groups;
}

// The Mac whose tasks the phone shows: the main one when it has Tasks on, else the first that does.
export function tasksRunner(runners: RunnerRow[]): RunnerRow | undefined {
  const on = runners.filter((r) => r.taskWorkspace);
  return on.find((r) => r.main) ?? on[0];
}

// A local calendar date as YYYY-MM-DD.
export function ymd(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "Today", "Tomorrow" or "Dec 20", and whether the date has passed. A time after the date is ignored.
export function dueLabel(dueAt: string, today: Date): { text: string; late: boolean } {
  const due = dueAt.slice(0, 10);
  const now = ymd(today);
  const next = new Date(today);
  next.setDate(next.getDate() + 1);
  if (due === now) return { text: 'Today', late: false };
  if (due === ymd(next)) return { text: 'Tomorrow', late: false };
  const [y, m, d] = due.split('-').map(Number);
  const text = MONTHS[m - 1] && d ? `${MONTHS[m - 1]} ${d}${y !== today.getFullYear() ? `, ${y}` : ''}` : dueAt;
  return { text, late: due < now };
}
