// The button color: one for the whole app, and one per project that wins over it.
// Kept apart from the screens so the rules can be tested without a phone.

export type Hex = `#${string}`;

// `app` is missing on the default colors. Projects are keyed `runnerId:projectId`,
// since a project id can repeat across runners.
export type AccentColors = { app?: Hex; projects: Record<string, Hex> };

export const NO_COLORS: AccentColors = { projects: {} };

// All the same brightness on purpose: white words read on every one of them, and
// every one stands out from both the light and the dark background.
export const SWATCHES: readonly { name: string; hex: Hex }[] = [
  { name: 'Red', hex: '#D93745' },
  { name: 'Orange', hex: '#C55218' },
  { name: 'Amber', hex: '#A26A09' },
  { name: 'Green', hex: '#208742' },
  { name: 'Teal', hex: '#0F8383' },
  { name: 'Blue', hex: '#2472E0' },
  { name: 'Indigo', hex: '#6569D9' },
  { name: 'Purple', hex: '#8D5CD0' },
  { name: 'Pink', hex: '#D03788' },
  { name: 'Slate', hex: '#68778A' },
];

export const projectKey = (runnerId: string, projectId: string) => `${runnerId}:${projectId}`;

// Reads what someone typed or pasted: "ff6b35", "#FF6B35" or the short "#f63".
export function parseHex(raw: unknown): Hex | undefined {
  if (typeof raw !== 'string') return undefined;
  const digits = raw.trim().replace(/^#/, '');
  if (!/^([0-9a-f]{3}|[0-9a-f]{6})$/i.test(digits)) return undefined;
  const full = digits.length === 3 ? digits.replace(/./g, '$&$&') : digits;
  return `#${full.toUpperCase()}`;
}

export function colorName(hex: Hex): string {
  return SWATCHES.find((s) => s.hex === hex)?.name ?? hex;
}

export function parseColors(raw: string | null): AccentColors {
  try {
    const saved = JSON.parse(raw ?? '') as { app?: unknown; projects?: unknown } | null;
    const app = parseHex(saved?.app);
    const projects: Record<string, Hex> = {};
    if (saved?.projects && typeof saved.projects === 'object') {
      for (const [key, value] of Object.entries(saved.projects)) {
        const hex = parseHex(value);
        if (hex) projects[key] = hex;
      }
    }
    return { ...(app ? { app } : {}), projects };
  } catch {
    // Nothing saved, or unreadable: use the default.
    return NO_COLORS;
  }
}

// No color takes the app back to its default.
export function withAppColor(colors: AccentColors, hex: Hex | undefined): AccentColors {
  return { ...(hex ? { app: hex } : {}), projects: colors.projects };
}

// No color takes the project back to the app's.
export function withProjectColor(colors: AccentColors, key: string, hex: Hex | undefined): AccentColors {
  const { [key]: _old, ...rest } = colors.projects;
  return { ...colors, projects: hex ? { ...rest, [key]: hex } : rest };
}

// The project's color, then the app's, then none (the default look).
// A thread can be in several projects: the first with a color wins.
export function pickColor(colors: AccentColors, keys: readonly string[] = []): Hex | undefined {
  for (const key of keys) if (colors.projects[key]) return colors.projects[key];
  return colors.app;
}

const channels = (hex: Hex) => [1, 3, 5].map((i) => parseInt(hex.slice(i, i + 2), 16));

function luminance(hex: Hex): number {
  const [r, g, b] = channels(hex).map((c) => {
    const s = c / 255;
    return s <= 0.04045 ? s / 12.92 : ((s + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}

// WCAG contrast, from 1 (the same) to 21 (black on white).
export function contrast(a: Hex, b: Hex): number {
  const [x, y] = [luminance(a), luminance(b)];
  return (Math.max(x, y) + 0.05) / (Math.min(x, y) + 0.05);
}

const WHITE: Hex = '#FFFFFF';
const BLACK: Hex = '#0A0A0A';

// White when it reads well, as on every swatch. Otherwise whichever reads better.
export function inkOn(hex: Hex): Hex {
  if (contrast(hex, WHITE) >= 4.5) return WHITE;
  return contrast(hex, WHITE) > contrast(hex, BLACK) ? WHITE : BLACK;
}

const MIN_EDGE = 1.5;

// A color close to the background, like white on the light look, would make a button
// vanish. This moves it a step at a time until its shape shows, and leaves the rest alone.
export function visibleOn(hex: Hex, background: Hex): Hex {
  const toward = luminance(background) > 0.5 ? 0 : 255;
  let out = hex;
  for (let step = 1; step <= 20 && contrast(out, background) < MIN_EDGE; step++) {
    const mixed = channels(hex).map((c) => Math.round(c + ((toward - c) * step) / 20));
    out = `#${mixed.map((c) => c.toString(16).padStart(2, '0')).join('').toUpperCase()}`;
  }
  return out;
}
