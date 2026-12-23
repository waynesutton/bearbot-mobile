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

// Private Prints stay on the runner that made them, so a thread there has to read them out.
export const LIST_PRINTS_REQUEST =
  'List the Prints on this runner, newest first, with each title, kind, id and date, and say which are published. Then ask which one I want to read here. Do not publish or change any.';

export function readPrintRequest(id: string, runner?: string): string {
  return `Read Print ${id} on ${runner ?? 'my Mac'} and show its contents here as Markdown. Describe any charts. Do not publish or change it.`;
}
