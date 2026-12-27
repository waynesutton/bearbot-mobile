// Prints from every runner on this phone's backend. Kept free of React so node can test it.
import type { PublishedPrint } from './api';

export type PrintRunner = { runnerId: string; name: string };
export type PrintGroup = { key: string; title: string; data: PublishedPrint[] };

// A Print's id comes from its title, so two Macs can each have the same one.
// The slug is its link, and the backend keeps that unique.
export function findPrint(prints: PublishedPrint[] | undefined, id: string, runnerId?: string): PublishedPrint | undefined {
  const same = (prints ?? []).filter((p) => p.id === id);
  const own = runnerId ? same.find((p) => p.runnerId === runnerId) : undefined;
  // A thread can move to another Mac after making a Print, so a lone match
  // still counts. With several and no owner known, guessing could open the wrong one.
  return own ?? (same.length === 1 ? same[0] : undefined);
}

// The runner's name, or undefined when the backend is too old to say who made it.
export function madeOn(print: PublishedPrint, runners: PrintRunner[] | undefined): string | undefined {
  if (!print.runnerId) return undefined;
  if (!runners) return undefined;
  return runners.find((r) => r.runnerId === print.runnerId)?.name ?? 'Another runner';
}

// One group a runner, in the order the runners are listed, then any that have left.
export function groupPrints(prints: PublishedPrint[], runners: PrintRunner[]): PrintGroup[] {
  const groups = new Map<string, PrintGroup>();
  for (const r of runners) groups.set(r.runnerId, { key: r.runnerId, title: r.name, data: [] });
  for (const print of prints) {
    const key = print.runnerId ?? '';
    let group = groups.get(key);
    if (!group) {
      group = { key, title: key ? 'Another runner' : 'Published', data: [] };
      groups.set(key, group);
    }
    group.data.push(print);
  }
  return [...groups.values()].filter((g) => g.data.length);
}

// Keep a text fallback for live Prints and Macs without private links.
export const LIST_PRINTS_REQUEST =
  'List the Prints on this runner, newest first, with each title, kind, id and date, and say which are published. Include existing private links as Markdown links labeled with the exact Print ID. Do not create links. Then ask which one I want to read here. Do not publish or change any.';

export function readPrintRequest(id: string, runner?: string): string {
  return `Read Print ${id} on ${runner ?? 'my Mac'} and show its contents here as Markdown. Describe any charts. Do not publish or change it.`;
}

// Match the runner's private Print names. Only open the paired site, never
// forward a device token or accept another site's sign-in page.
export function privatePrintUrl(site: string, input: string): string | undefined {
  const base = site.replace(/\/+$/, '');
  if (!/^https:\/\/[a-z0-9.-]+(:\d+)?$/i.test(base)) return;
  const value = input.trim();
  const name = value.startsWith(base + '/a/') ? value.slice(base.length + 3) : value.replace(/^\/a\//, '');
  if (!/^[a-z0-9][a-z0-9-]{1,38}[a-z0-9]$/.test(name) || /^[a-f0-9]{32}$/.test(name)) return;
  if (['auth', 'data', 'card', 'access-request', 'access-status'].includes(name)) return;
  return base + '/a/' + name;
}

export function privateLinkRequest(id: string): string {
  return `Find Print ${id} on this Mac. Reuse its existing private link. If none exists, ask me to approve a private link with name_print_link (private: true). Never publish, rename or edit it. Only after verifying the link, reply with a Markdown link labeled exactly ${id} using its full private URL. If unavailable, explain why.`;
}

// Replies arrive newest first. Only associate a link explicitly labeled with
// the Print ID, since one thread can discuss several different Prints.
export function privatePrintLinks(messages: readonly { role: string; text: string }[]) {
  const links = new Map<string, string>();
  for (const message of messages) {
    if (message.role !== 'assistant') continue;
    for (const [, id, url] of message.text.matchAll(/\[(pg_[a-z0-9_]{1,77})\]\((https:\/\/[^\s)]+\/a\/[a-z0-9-]+)\)/g)) {
      if (!links.has(id)) links.set(id, url);
    }
  }
  return links;
}
