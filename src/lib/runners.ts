// Which Mac a new thread goes to. Kept free of React so node can test it.
import type { RunnerRow } from './api';

// How long ago a runner must have checked in to count as online (the backend uses 3 minutes).
const ONLINE_MS = 3 * 60_000;

export function isOnline(runner: Pick<RunnerRow, 'lastSeenAt'>, now: number): boolean {
  const seen = Date.parse(runner.lastSeenAt);
  return !Number.isNaN(seen) && now - seen < ONLINE_MS;
}

// The main Mac when it's online, then any online one, then the main Mac to
// wait for. Draining Macs are never picked.
export function defaultRunner(runners: RunnerRow[], now: number): RunnerRow | undefined {
  const usable = runners.filter((r) => !r.draining);
  const main = usable.find((r) => r.main);
  if (main && isOnline(main, now)) return main;
  return usable.find((r) => isOnline(r, now)) ?? main ?? usable[0];
}

export function startTarget(runners: RunnerRow[], id: string | null, now: number) {
  // An explicit destination must never fall back to another machine.
  return id === null ? defaultRunner(runners, now) : runners.find(r => r.runnerId === id && !r.draining);
}

export function startStatus(runner: RunnerRow | undefined, now: number, taken: boolean) {
  if (taken) return 'Starting';
  if (!runner) return 'Saved';
  return isOnline(runner, now) ? 'Queued' : 'Offline';
}
