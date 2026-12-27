// Finds web addresses in plain words, with or without https:// in front.
// Kept free of React so node can test it.

export type LinkPart = { text: string; href?: string };

// An address with no https:// looks a lot like a file or a line of code
// (package.json, Node.js, console.log), so only these endings count.
const SURE = 'com|org|net|dev|ai|app|io|co|edu|gov|xyz|cloud|site|gg|tv|fm|us|uk|ca|de|eu';
// These are also everyday words or file types (build.sh, user.me), so they need a path after them.
const WITH_PATH = 'sh|so|me|to|be|ly|page|link|design|blog|info|tech|new|run|build|chat|tools';

const FULL = 'https?:\\/\\/[^\\s<>)\\]`]+';
// Not inside an email, a file path or a longer name. Lower case only, which leaves out Safari.app.
// Each part of a name is runs of letters and digits joined by hyphens, so there's one way to read it.
// The shorter [a-z0-9](?:[a-z0-9-]*[a-z0-9])? froze the phone on a long file name: its time doubled
// with each letter in Hermes, the phone's engine. Node doesn't show it, so try changes here in Hermes.
const BARE =
  '(?<![\\w@./~$-])(?!(?:com|org|net)\\.)(?:[a-z0-9]+(?:-+[a-z0-9]+)*\\.)+' +
  `(?:(?:${SURE})(?!\\.?[\\w@(-])|(?:${WITH_PATH})(?=\\/\\w))` +
  '(?::\\d{2,5})?(?:[/?#][^\\s<>)\\]`]*)?';
const ADDRESS = new RegExp(`\\b${FULL}|${BARE}`, 'g');
const WHOLE = new RegExp(`^(?:${FULL}|${BARE})$`);

// The full stop or comma that ends a sentence isn't part of the address.
export const trimAddress = (address: string) => address.replace(/[.,;:!?'"*\u2019\u201D\u2026]+$/, '');

const withScheme = (address: string) => (/^https?:\/\//i.test(address) ? address : `https://${address}`);

// Where to go when the whole of `value` is an address.
export function webAddress(value: string): string | undefined {
  return WHOLE.test(value) ? withScheme(value) : undefined;
}

export function splitLinks(text: string): LinkPart[] {
  const out: LinkPart[] = [];
  let last = 0;
  for (const m of text.matchAll(ADDRESS)) {
    const at = m.index ?? 0;
    const address = trimAddress(m[0]);
    if (at > last) out.push({ text: text.slice(last, at) });
    out.push({ text: address, href: withScheme(address) });
    last = at + address.length;
  }
  if (last < text.length) out.push({ text: text.slice(last) });
  return out;
}
