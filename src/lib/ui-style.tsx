// How the app looks and feels: the inbox's layout, the header's icons, light or dark, button colors, and haptics.
// Saved in the Keychain beside the session. expo-secure-store is already in the
// app, so this needs no new native module.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { Appearance } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import { NO_COLORS, parseColors, withAppColor, withProjectColor, type AccentColors, type Hex } from './accent';
import { DEFAULT_HEADER, isDefaultHeader, parseHeader, type HeaderId } from './header-icons';
import { setHapticsEnabled } from './motion';

export type UiStyle = 'classic' | 'bot';
export type AppearanceChoice = 'system' | 'light' | 'dark';

// Keychain key. Versioned like the session key, so a new layout can read it safely.
const UI_STYLE_KEY = 'bearbot.ui.v1';

const LIST_KEY = 'bearbot.projectList.v1';
const HEADER_KEY = 'bearbot.header.v1';
const APPEARANCE_KEY = 'bearbot.appearance.v1';
const COLORS_KEY = 'bearbot.colors.v1';
const HAPTICS_KEY = 'bearbot.haptics.v1';

// Turns the whole app, with its alerts, menus and keyboard. The colors in theme.ts follow.
function applyAppearance(choice: AppearanceChoice) {
  Appearance.setColorScheme(choice === 'system' ? 'auto' : choice);
}

type UiStyleValue = {
  header: HeaderId[];
  setHeader: (next: HeaderId[]) => void;
  projectList: boolean;
  setProjectList: (list: boolean) => void;
  style: UiStyle;
  setStyle: (next: UiStyle) => void;
  appearance: AppearanceChoice;
  setAppearance: (next: AppearanceChoice) => void;
  colors: AccentColors;
  // No color resets to the default look.
  setAppColor: (hex?: Hex) => void;
  // No color resets the project to the app's color.
  setProjectColor: (key: string, hex?: Hex) => void;
  resetProjectColors: () => void;
  haptics: boolean;
  setHaptics: (on: boolean) => void;
};

const UiStyleContext = createContext<UiStyleValue | null>(null);

export function UiStyleProvider({ children }: { children: ReactNode }) {
  const [header, setHeaderState] = useState<HeaderId[]>([...DEFAULT_HEADER]);
  const [projectList, setList] = useState(false);
  const [style, setStyleState] = useState<UiStyle>('classic');
  const [appearance, setAppearanceState] = useState<AppearanceChoice>('system');
  const [colors, setColors] = useState<AccentColors>(NO_COLORS);
  const [haptics, setHapticsState] = useState(true);
  // False until the saved choice is read, so the inbox never flashes the wrong look.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await SecureStore.getItemAsync(UI_STYLE_KEY);
        if (raw === 'classic' || raw === 'bot') setStyleState(raw);
        setList((await SecureStore.getItemAsync(LIST_KEY)) === 'list');
        setHeaderState(parseHeader(await SecureStore.getItemAsync(HEADER_KEY)));
        const look = await SecureStore.getItemAsync(APPEARANCE_KEY);
        if (look === 'light' || look === 'dark') {
          setAppearanceState(look);
          applyAppearance(look);
        }
        setColors(parseColors(await SecureStore.getItemAsync(COLORS_KEY)));
        const feel = (await SecureStore.getItemAsync(HAPTICS_KEY)) !== 'off';
        setHapticsState(feel);
        setHapticsEnabled(feel);
      } catch {
        // Keep defaults for unreadable preferences.
      } finally {
        setReady(true);
      }
    })();
  }, []);

  // Show the choice at once, then save it. If the save fails, the choice only
  // resets to classic after the next launch.
  const setStyle = useCallback((next: UiStyle) => {
    setStyleState(next);
    SecureStore.setItemAsync(UI_STYLE_KEY, next).catch(() => {});
  }, []);

  const setProjectList = useCallback((list: boolean) => {
    setList(list);
    SecureStore.setItemAsync(LIST_KEY, list ? 'list' : 'grid').catch(() => {});
  }, []);

  const setAppearance = useCallback((next: AppearanceChoice) => {
    setAppearanceState(next);
    applyAppearance(next);
    SecureStore.setItemAsync(APPEARANCE_KEY, next).catch(() => {});
  }, []);

  const saveColors = useCallback((next: AccentColors) => {
    setColors(next);
    SecureStore.setItemAsync(COLORS_KEY, JSON.stringify(next)).catch(() => {});
  }, []);
  const setAppColor = useCallback((hex?: Hex) => saveColors(withAppColor(colors, hex)), [colors, saveColors]);
  const setProjectColor = useCallback((key: string, hex?: Hex) => saveColors(withProjectColor(colors, key, hex)), [colors, saveColors]);
  const resetProjectColors = useCallback(() => saveColors({ ...colors, projects: {} }), [colors, saveColors]);

  const setHaptics = useCallback((on: boolean) => {
    setHapticsState(on);
    setHapticsEnabled(on);
    SecureStore.setItemAsync(HAPTICS_KEY, on ? 'on' : 'off').catch(() => {});
  }, []);

  // The default is not saved, so a phone that never changed it follows later defaults.
  const setHeader = useCallback((next: HeaderId[]) => {
    setHeaderState(next);
    const save = isDefaultHeader(next) ? SecureStore.deleteItemAsync(HEADER_KEY) : SecureStore.setItemAsync(HEADER_KEY, JSON.stringify(next));
    save.catch(() => {});
  }, []);

  const value = useMemo(() => ({ header, setHeader, style, setStyle, projectList, setProjectList, appearance, setAppearance, colors, setAppColor, setProjectColor, resetProjectColors, haptics, setHaptics }), [header, setHeader, style, setStyle, projectList, setProjectList, appearance, setAppearance, colors, setAppColor, setProjectColor, resetProjectColors, haptics, setHaptics]);

  if (!ready) return null;
  return <UiStyleContext.Provider value={value}>{children}</UiStyleContext.Provider>;
}

export function useUiStyle(): UiStyleValue {
  const value = useContext(UiStyleContext);
  if (!value) throw new Error('useUiStyle must be used inside UiStyleProvider');
  return value;
}
