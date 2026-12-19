// Black and white palette. One place to change colors for the whole app.
export const theme = {
  bg: '#FFFFFF',
  surface: '#F5F5F5',
  ink: '#0A0A0A',
  muted: '#6B6B6B',
  line: '#E5E5E5',
  inverse: '#0A0A0A',
  inverseInk: '#FFFFFF',
  danger: '#B00020',
} as const;

// Shared spacing and radius, so screens line up.
export const space = { xs: 6, sm: 10, md: 16, lg: 24 } as const;
// lg is for cards, bubbles and the composer. pill makes a capsule of any height.
export const radius = { sm: 10, md: 16, lg: 22, pill: 999 } as const;

// How long ago a runner must have checked in to count as online (the backend uses 3 minutes).
export const RUNNER_ONLINE_MS = 3 * 60_000;

// A short "5m ago" style label for times from the backend.
export function timeAgo(iso: string, now: number = Date.now()): string {
  const then = Date.parse(iso);
  if (Number.isNaN(then)) return '';
  const minutes = Math.max(0, Math.round((now - then) / 60_000));
  if (minutes < 1) return 'now';
  if (minutes < 60) return `${minutes}m`;
  const hours = Math.round(minutes / 60);
  if (hours < 24) return `${hours}h`;
  return `${Math.round(hours / 24)}d`;
}
