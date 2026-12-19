// The inbox's look: the classic list, or the bot view with a grid of projects.
// Saved in the Keychain beside the session. expo-secure-store is already in the
// app, so this needs no new native module.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';

export type UiStyle = 'classic' | 'bot';

// Keychain key. Versioned like the session key, so a new layout can read it safely.
const UI_STYLE_KEY = 'bearbot.ui.v1';

type UiStyleValue = {
  style: UiStyle;
  setStyle: (next: UiStyle) => void;
};

const UiStyleContext = createContext<UiStyleValue | null>(null);

export function UiStyleProvider({ children }: { children: ReactNode }) {
  const [style, setStyleState] = useState<UiStyle>('classic');
  // False until the saved choice is read, so the inbox never flashes the wrong look.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await SecureStore.getItemAsync(UI_STYLE_KEY);
        if (raw === 'classic' || raw === 'bot') setStyleState(raw);
      } catch {
        // An unreadable choice falls back to the classic list.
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

  const value = useMemo(() => ({ style, setStyle }), [style, setStyle]);

  if (!ready) return null;
  return <UiStyleContext.Provider value={value}>{children}</UiStyleContext.Provider>;
}

export function useUiStyle(): UiStyleValue {
  const value = useContext(UiStyleContext);
  if (!value) throw new Error('useUiStyle must be used inside UiStyleProvider');
  return value;
}
