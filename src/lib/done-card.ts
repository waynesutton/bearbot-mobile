// When the Done card shows, and the words and times on it. Kept free of React
// so node can test it. The rules match Threadbear's own iPhone app and website.
import type { ThreadMessage, ThreadRow } from './api';
import { hibernateChoices, type HibernateChoice } from './thread-menu.ts';

export type LooseEnd = NonNullable<ThreadRow['looseEnds']>[number];

// Still at its own work, such as a background job or waiting on another thread.
const WORKING_STATES = ['working', 'job', 'onThreads', 'landing', 'appRestart', 'sending'];

// True when the last turn finished and needs nothing from you.
export function isDone(thread: ThreadRow, last: ThreadMessage | undefined): boolean {
  return (
    thread.status === 'idle' &&
    last?.role === 'assistant' &&
    !thread.needsYou &&
    !thread.working &&
    !thread.pendingApproval &&
    !thread.waitingForNetwork &&
    !thread.asks?.some((a) => !a.ticked) &&
    !WORKING_STATES.includes(thread.waitState ?? '')
  );
}

// What's still open first, then the check-ins already booked.
export function orderedEnds(ends: LooseEnd[] = []): LooseEnd[] {
  return [...ends.filter((e) => e.kind !== 'scheduled'), ...ends.filter((e) => e.kind === 'scheduled')];
}

// "Fri, Nov 13, 9:30 AM: check the deploy" for a booked check-in, else its own words.
export function endText(end: LooseEnd): string {
  const at = end.kind === 'scheduled' && end.at ? new Date(end.at) : undefined;
  if (!at || Number.isNaN(at.getTime())) return end.text;
  return `${at.toLocaleString(undefined, { weekday: 'short', month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' })}: ${end.text}`;
}

// Ticking a follow-up, or unticking it. Pick-one cards keep only the latest.
export function toggleFollowUp(picked: number[], index: number, pickOne: boolean): number[] {
  if (picked.includes(index)) return picked.filter((i) => i !== index);
  return pickOne ? [index] : [...picked, index].sort((a, b) => a - b);
}

// One follow-up goes as it is, several as a list.
export function followUpMessage(next: string[], picked: number[]): string {
  const steps = picked.map((i) => next[i]).filter(Boolean);
  return steps.length === 1 ? steps[0] : steps.map((s) => `- ${s}`).join('\n');
}

// A follow-up can link a thread or PR. The row shows the link's words only.
export function linkWords(text: string): string {
  return text.replace(/!?\[((?:\\.|[^\]\\\n])*)\]\([^)\s]*\)/g, (_, words: string) => words.replace(/\\([[\]])/g, '$1'));
}

// The card's short wake times, at the same moments as the thread menu's.
export function cardHibernateChoices(now: Date): HibernateChoice[] {
  const [hours, tomorrow, , needed] = hibernateChoices(now);
  return [
    { label: '2 hours', until: hours.until },
    { label: 'Tomorrow', until: tomorrow.until },
    { label: 'Until needed', until: needed.until },
  ];
}
