// Every task, live. The backend hands them out 250 at a time in id order, so
// this follows up to four pages: enough for 1,000 tasks.
import { useQuery } from 'convex/react';
import { tasksList, tasksPreferences, type Task, type TaskPreferences } from './api';

const PAGE = 250;

export function useTasks(token: string, enabled: boolean): { tasks: Task[] | undefined; prefs: TaskPreferences | undefined; more: boolean } {
  const auth = { token };
  const prefs = useQuery(tasksPreferences, enabled ? { auth } : 'skip');
  const p1 = useQuery(tasksList, enabled ? { auth, limit: PAGE } : 'skip');
  const p2 = useQuery(tasksList, enabled && p1?.next ? { auth, limit: PAGE, after: p1.next } : 'skip');
  const p3 = useQuery(tasksList, enabled && p2?.next ? { auth, limit: PAGE, after: p2.next } : 'skip');
  const p4 = useQuery(tasksList, enabled && p3?.next ? { auth, limit: PAGE, after: p3.next } : 'skip');

  // Wait for each page that's been asked for, so the list doesn't grow in jumps.
  const pages = [p1, p2, p3, p4];
  const asked = [true, Boolean(p1?.next), Boolean(p2?.next), Boolean(p3?.next)];
  if (pages.some((p, i) => asked[i] && p === undefined)) return { tasks: undefined, prefs, more: false };
  return { tasks: pages.flatMap((p) => p?.items ?? []), prefs, more: Boolean(p4?.next) };
}
