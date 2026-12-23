// The button color for the screen you're on. Anything that was theme.inverse and can be
// tapped or picked takes its color from here, so a new color shows everywhere at once.
import { createContext, useContext, type ReactNode } from 'react';
import type { ColorValue } from 'react-native';
import { inkOn, pickColor, visibleOn, type Hex } from './accent';
import { theme, themed } from './theme';
import { useUiStyle } from './ui-style';

export type Accent = {
  // Buttons and whatever is picked, and the words on them.
  fill: ColorValue;
  ink: ColorValue;
  // Quieter words on a picked row.
  faint: ColorValue;
  // Your own message bubbles and the project circles, and the words on them.
  mine: ColorValue;
  mineInk: ColorValue;
};

const DEFAULT: Accent = { fill: theme.inverse, ink: theme.inverseInk, faint: theme.line, mine: theme.mine, mineInk: theme.mineInk };

// Native colors are made once per hex, so a long list doesn't build one per row.
const made = new Map<Hex, Accent>();

export function accentFor(hex: Hex | undefined): Accent {
  if (!hex) return DEFAULT;
  const known = made.get(hex);
  if (known) return known;
  // theme.bg's two sides.
  const light = visibleOn(hex, '#FFFFFF');
  const dark = visibleOn(hex, '#282C34');
  const fill = themed(light, dark);
  const ink = themed(inkOn(light), inkOn(dark));
  const accent: Accent = { fill, ink, faint: ink, mine: fill, mineInk: ink };
  made.set(hex, accent);
  return accent;
}

const Scope = createContext<readonly string[]>([]);

// Everything inside belongs to these projects (projectKey), so their color wins over the app's.
export function AccentScope({ projects, children }: { projects: readonly string[]; children: ReactNode }) {
  return <Scope.Provider value={projects}>{children}</Scope.Provider>;
}

// Pass projects only where there is no AccentScope around the caller, such as a
// screen's own buttons or one project's circle in a list of them.
export function useAccent(projects?: readonly string[]): Accent {
  const scope = useContext(Scope);
  const { colors } = useUiStyle();
  return accentFor(pickColor(colors, projects ?? scope));
}
