import { DynamicColorIOS, Platform, useColorScheme, type ColorValue } from 'react-native';

// A color with a light and a dark side. iOS swaps them itself, so styles made
// once with StyleSheet.create still change with the Appearance setting.
export function themed(light: string, dark: string): ColorValue {
  return Platform.OS === 'ios' ? DynamicColorIOS({ light, dark }) : light;
}

// One place to change colors for the whole app. Light is black and white.
// Dark follows One Dark Pro: a blue slate, soft white text and its syntax colors as accents.
export const theme = {
  bg: themed('#FFFFFF', '#282C34'),
  surface: themed('#F5F5F5', '#333842'),
  // What floats over a screen or a surface: menus, the search bar, task cards.
  raised: themed('#FFFFFF', '#3A3F4B'),
  // A grey button on a plain background.
  fill: themed('#E3E3E8', '#3E4451'),
  ink: themed('#0A0A0A', '#E6E9EF'),
  muted: themed('#6B6B6B', '#A3ABBA'),
  line: themed('#E5E5E5', '#484E5B'),
  // Main buttons, and whatever is picked.
  inverse: themed('#0A0A0A', '#61AFEF'),
  inverseInk: themed('#FFFFFF', '#1B1F26'),
  // Your own message bubbles and the project circles. Quieter than a button, since they fill the screen.
  mine: themed('#0A0A0A', '#34506E'),
  mineInk: themed('#FFFFFF', '#EDF3FA'),
  link: themed('#0A0A0A', '#61AFEF'),
  code: themed('#0A0A0A', '#98C379'),
  running: themed('#0A0A0A', '#98C379'),
  attention: themed('#0A0A0A', '#E5C07B'),
  warning: themed('#C76A00', '#D19A66'),
  danger: themed('#B00020', '#F0808A'),
  // Behind found words, and the passage you're on. Both read with black words, in light and dark.
  hit: '#FFE27A',
  hitNow: '#FFB02E',
  hitInk: '#0A0A0A',
} as const;

// Borders need their own colors: React Native draws a border with the build's own
// light or dark side, not the one picked in Settings, so a themed() color comes out
// wrong there. These are plain colors that read on both.
export const edge = {
  line: 'rgba(125,133,148,0.24)',
  ring: '#7F8694',
  danger: '#D9485A',
} as const;

// For the few borders that must match the text or the screen behind them. Set it inline.
export function useEdge() {
  const dark = useColorScheme() === 'dark';
  return { ink: dark ? '#E6E9EF' : '#0A0A0A', bg: dark ? '#282C34' : '#FFFFFF' };
}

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
