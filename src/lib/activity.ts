import type { ThreadRow } from './api';

// The runner can be idle while work it started continues.
const labels = new Map([
  ['working', 'Working'],
  ['job', 'Waiting for a background job'],
  ['onThreads', 'Waiting for other threads'],
  ['landing', 'Landing changes'],
  ['appRestart', 'Waiting for an app restart'],
  ['sending', 'Sending'],
]);

export function activityLabel(thread: ThreadRow): string | undefined {
  if (thread.archivedAt || thread.view === 'den') return undefined;
  return thread.working?.trim() || labels.get(thread.waitState ?? '') ||
    (thread.status === 'running' ? 'Working' : undefined);
}
