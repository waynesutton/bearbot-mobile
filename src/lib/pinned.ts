// Where the pictures an agent pinned go. Kept free of React so node can test it.
import type { PhoneImage } from './api';
import type { Item } from './turns';

// Each one is a download and a decoded picture, and the backend can hold hundreds.
const MAX = 10;

// Pinned pictures by the message they show under. A pin is saved under the
// step that made it, which sits inside the closed "Worked for" line, so it
// goes under the first words from the agent on show after it. In a turn with
// none after it (still going, or the pin came last), under the last words
// before it. Never under another turn's reply. Items are newest first, as the
// thread lists them.
export function pinnedUnder(images: PhoneImage[], items: Item[]): Map<number, PhoneImage[]> {
  const under = new Map<number, PhoneImage[]>();
  const pins = images.filter((p) => p.pinned);
  if (!pins.length) return under;
  const shown = items.flatMap((i) => (i.kind === 'message' ? [i.m] : [])).reverse();
  for (const pin of pins) {
    let reply: number | undefined;
    for (const m of shown) {
      if (m.role === 'assistant') {
        reply = m.seq;
        if (m.seq >= pin.seq) break;
      } else if (m.origin !== 'runner') {
        // Your message: the turns before it are over, and past the pin so is its own.
        if (m.seq > pin.seq) break;
        reply = undefined;
      }
    }
    if (reply === undefined) continue;
    const there = under.get(reply) ?? [];
    if (there.length < MAX) under.set(reply, [...there, pin]);
  }
  return under;
}
