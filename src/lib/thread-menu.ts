// The words and times behind a thread's menu. Kept free of React so node can test it.

// Hibernating with no end date: the thread sleeps until a message wakes it.
export const UNTIL_NEEDED = '9999-12-31T00:00:00.000Z';

export type HibernateChoice = { label: string; until: string };

// The quick picks for Hibernate, from now.
export function hibernateChoices(now: Date): HibernateChoice[] {
  const later = new Date(now.getTime() + 2 * 3600_000);
  const tomorrow = new Date(now);
  tomorrow.setDate(tomorrow.getDate() + 1);
  tomorrow.setHours(9, 0, 0, 0);
  const week = new Date(now);
  week.setDate(week.getDate() + 7);
  week.setHours(9, 0, 0, 0);
  return [
    { label: 'For 2 hours', until: later.toISOString() },
    { label: 'Until tomorrow at 9', until: tomorrow.toISOString() },
    { label: 'For a week', until: week.toISOString() },
    { label: 'Until I message it', until: UNTIL_NEEDED },
  ];
}

// A shared thread's web link. The site is the backend's address with .convex.site.
export function shareLink(deploymentURL: string, slug: string | undefined, site?: string): string | undefined {
  if (!slug) return undefined;
  let base = site?.replace(/\/+$/, '');
  if (!base) {
    const m = /^https:\/\/([a-z0-9-]+)\.convex\.cloud\/?$/i.exec(deploymentURL);
    if (!m) return undefined;
    base = `https://${m[1]}.convex.site`;
  }
  return `${base}/s/${encodeURIComponent(slug)}`;
}

// "$1.62 so far". Small amounts keep their cents.
export function costLabel(usd: number | undefined): string | undefined {
  if (usd === undefined || !Number.isFinite(usd) || usd <= 0) return undefined;
  return `$${usd.toFixed(2)} so far`;
}

// The folder's last two parts, so a long path still says where the thread works.
export function shortFolder(cwd: string | undefined): string | undefined {
  if (!cwd) return undefined;
  const parts = cwd.split('/').filter(Boolean);
  return parts.length <= 2 ? cwd : `…/${parts.slice(-2).join('/')}`;
}
