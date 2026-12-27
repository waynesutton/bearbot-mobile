import type { ProjectRow, ThreadRow } from './api';

// Threads that need you first, then the most recent, with archived ones after everything still open.
export function sortThreads(threads: ThreadRow[]): ThreadRow[] {
  return [...threads].sort((a, b) => {
    if (Boolean(a.archivedAt) !== Boolean(b.archivedAt)) return a.archivedAt ? 1 : -1;
    if (a.needsYou !== b.needsYou) return a.needsYou ? -1 : 1;
    return b.lastActivityMs - a.lastActivityMs;
  });
}

// The most phone:projectThreads will send.
const MAX_THREADS = 1000;

// How many threads to ask for to get the whole project: without a limit the
// backend stops at 50. In steps of 100, so one new thread doesn't reload the list.
export function allThreadsLimit(threadCount: number): number {
  return Math.min(MAX_THREADS, (Math.floor(threadCount / 100) + 1) * 100);
}

// Joins lists into one. A thread caught moving between two of them shows once.
export function mergeThreads(...lists: (ThreadRow[] | undefined)[]): ThreadRow[] {
  return [...new Map(lists.flatMap((l) => l ?? []).map((t) => [t.threadId, t])).values()];
}

// The projects a new thread can go in. The one it was opened from comes first:
// further along the row it's off screen, and it looks like nothing is picked.
export function projectChoices(projects: ProjectRow[], openedFrom: string | null): ProjectRow[] {
  const open = projects.filter((p) => !p.archived);
  const here = open.filter((p) => `${p.runnerId}/${p.id}` === openedFrom);
  return [...here, ...open.filter((p) => !here.includes(p))];
}
