// Sorting tasks into their columns, and due dates. Kept free of React so node can test it.
import type { Task, TaskColumn, TaskPreferences } from './api';

// The backend added board columns at this API version.
export const TASKS_API = 89;

// Only used when the backend sends no columns, which it shouldn't.
const FALLBACK: TaskColumn[] = [
  { id: 'backlog', name: 'Backlog', status: 'backlog' },
  { id: 'todo', name: 'To do', status: 'todo' },
  { id: 'doing', name: 'Doing', status: 'doing' },
  { id: 'done', name: 'Done', status: 'done' },
];

// The columns to draw, in the given order, without archived ones.
export function orderedColumns(prefs: TaskPreferences | undefined, order: 'board' | 'list'): TaskColumn[] {
  const columns = (prefs?.columns?.length ? prefs.columns : FALLBACK).filter((c) => !c.archived);
  const ids = (order === 'board' ? prefs?.boardColumnOrder : prefs?.sectionOrder) ?? [];
  const rank = (c: TaskColumn) => {
    const at = ids.indexOf(c.id);
    return at === -1 ? ids.length + columns.indexOf(c) : at;
  };
  return [...columns].sort((a, b) => rank(a) - rank(b));
}

export function columnOf(task: Pick<Task, 'columnId' | 'status'>): string {
  return task.columnId ?? task.status;
}

export type TaskGroup = { column: TaskColumn; tasks: Task[] };

// Every column with its tasks in their saved order. A task in a column that
// isn't drawn goes to the first column with its status, so none is lost.
export function groupTasks(tasks: Task[], columns: TaskColumn[]): TaskGroup[] {
  const groups = columns.map((column) => ({ column, tasks: [] as Task[] }));
  for (const task of tasks) {
    const group = groups.find((g) => g.column.id === columnOf(task)) ?? groups.find((g) => g.column.status === task.status) ?? groups[0];
    group?.tasks.push(task);
  }
  for (const g of groups) g.tasks.sort((a, b) => a.position - b.position);
  return groups;
}

// A local calendar date as YYYY-MM-DD.
export function ymd(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

export function addDays(date: Date, days: number): Date {
  const next = new Date(date);
  next.setDate(next.getDate() + days);
  return next;
}

const MONTHS = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];

// "Today", "Tomorrow" or "Dec 20", and whether the date has passed.
export function dueLabel(due: string, today: Date): { text: string; late: boolean } {
  const now = ymd(today);
  if (due === now) return { text: 'Today', late: false };
  if (due === ymd(addDays(today, 1))) return { text: 'Tomorrow', late: false };
  const [y, m, d] = due.split('-').map(Number);
  const text = MONTHS[m - 1] ? `${MONTHS[m - 1]} ${d}${y !== today.getFullYear() ? `, ${y}` : ''}` : due;
  return { text, late: due < now };
}

export function newTaskId(): string {
  return `t_${Date.now().toString(36)}${Math.random().toString(36).slice(2, 8)}`;
}
