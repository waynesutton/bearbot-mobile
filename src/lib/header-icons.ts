// Which icons the home header shows, and in what order. Kept apart from the
// screens so the rules can be tested without a phone.
export const DEFAULT_HEADER = ['home', 'inbox', 'stars', 'running', 'tasks', 'menu'] as const;
export const HEADER_IDS = [...DEFAULT_HEADER, 'projects', 'hibernating', 'archive', 'prints', 'settings'] as const;
export type HeaderId = typeof HEADER_IDS[number];

// Seven 44 point buttons still fit the narrowest iPhone with room between them.
export const MAX_HEADER = 7;

// The menu is the way back to Settings, so it can move but never leave.
export const isLocked = (id: HeaderId) => id === 'menu';

// Cleans a saved or edited list: drops unknown and repeated icons, and keeps the menu.
function clean(ids: readonly unknown[]): HeaderId[] {
  const known = [...new Set(ids)].filter((id): id is HeaderId => HEADER_IDS.includes(id as HeaderId));
  const rest: HeaderId[] = known.filter(id => !isLocked(id)).slice(0, MAX_HEADER - 1);
  const at = known.findIndex(isLocked);
  rest.splice(at < 0 ? rest.length : at, 0, 'menu');
  return rest;
}

export function parseHeader(raw: string | null): HeaderId[] {
  try {
    const saved: unknown = JSON.parse(raw ?? '');
    if (Array.isArray(saved)) return clean(saved);
  } catch {
    // Nothing saved, or unreadable: use the default.
  }
  return [...DEFAULT_HEADER];
}

export const isDefaultHeader = (ids: readonly HeaderId[]) => ids.join() === DEFAULT_HEADER.join();

export const hiddenIcons = (ids: readonly HeaderId[]) => HEADER_IDS.filter(id => !ids.includes(id));

export function addIcon(ids: HeaderId[], id: HeaderId): HeaderId[] {
  if (ids.includes(id) || ids.length >= MAX_HEADER) return ids;
  // A menu at the end stays at the end.
  return ids.at(-1) === 'menu' ? [...ids.slice(0, -1), id, 'menu'] : [...ids, id];
}

export function removeIcon(ids: HeaderId[], id: HeaderId): HeaderId[] {
  return isLocked(id) ? ids : ids.filter(other => other !== id);
}

export function moveIcon(ids: HeaderId[], id: HeaderId, by: -1 | 1): HeaderId[] {
  const from = ids.indexOf(id);
  const to = from + by;
  if (from < 0 || to < 0 || to >= ids.length) return ids;
  const next = [...ids];
  [next[from], next[to]] = [next[to], next[from]];
  return next;
}
