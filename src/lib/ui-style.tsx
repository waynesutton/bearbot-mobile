// The inbox's look: the classic list, or the bot view with projects, and the header's icons.
// Saved in the Keychain beside the session. expo-secure-store is already in the
// app, so this needs no new native module.
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { DEFAULT_HEADER, isDefaultHeader, parseHeader, type HeaderId } from './header-icons';

export type UiStyle = 'classic' | 'bot';

// Keychain key. Versioned like the session key, so a new layout can read it safely.
const UI_STYLE_KEY = 'bearbot.ui.v1';

const LIST_KEY = 'bearbot.projectList.v1';
const HEADER_KEY = 'bearbot.header.v1';

type UiStyleValue = {
  header: HeaderId[];
  setHeader: (next: HeaderId[]) => void;
  projectList: boolean;
  setProjectList: (list: boolean) => void;
  style: UiStyle;
  setStyle: (next: UiStyle) => void;
};

const UiStyleContext = createContext<UiStyleValue | null>(null);

export function UiStyleProvider({ children }: { children: ReactNode }) {
  const [header, setHeaderState] = useState<HeaderId[]>([...DEFAULT_HEADER]);
  const [projectList, setList] = useState(false);
  const [style, setStyleState] = useState<UiStyle>('classic');
  // False until the saved choice is read, so the inbox never flashes the wrong look.
  const [ready, setReady] = useState(false);

  useEffect(() => {
    (async () => {
      try {
        const raw = await SecureStore.getItemAsync(UI_STYLE_KEY);
        if (raw === 'classic' || raw === 'bot') setStyleState(raw);
        setList((await SecureStore.getItemAsync(LIST_KEY)) === 'list');
        setHeaderState(parseHeader(await SecureStore.getItemAsync(HEADER_KEY)));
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

  // The default is not saved, so a phone that never changed it follows later defaults.
  const setHeader = useCallback((next: HeaderId[]) => {
    setHeaderState(next);
    const save = isDefaultHeader(next) ? SecureStore.deleteItemAsync(HEADER_KEY) : SecureStore.setItemAsync(HEADER_KEY, JSON.stringify(next));
    save.catch(() => {});
  }, []);

  const value = useMemo(() => ({ header, setHeader, style, setStyle, projectList, setProjectList }), [header, setHeader, style, setStyle, projectList, setProjectList]);

  if (!ready) return null;
  return <UiStyleContext.Provider value={value}>{children}</UiStyleContext.Provider>;
}

export function useUiStyle(): UiStyleValue {
  const value = useContext(UiStyleContext);
  if (!value) throw new Error('useUiStyle must be used inside UiStyleProvider');
  return value;
}
