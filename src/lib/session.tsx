// The paired session: the deployment URL and the phone token, kept in the
// iPhone Keychain (expo-secure-store). Other screens read it with useSession().
import { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import * as SecureStore from 'expo-secure-store';
import { ConvexProvider, ConvexReactClient, useQuery_experimental as useResult } from 'convex/react';
import { ConvexHttpClient } from 'convex/browser';
import { phoneMe, tokensClaim, type Me } from './api';
import type { Pairing } from './pairing';

// Keychain key. Only this app can read it.
const SESSION_KEY = 'bearbot.session.v1';

export type Session = {
  deploymentURL: string;
  token: string;
  expiresAt: string;
  name: string;
  apiVersion: number;
};

type SessionContextValue = {
  // False until the Keychain has been read once at launch.
  ready: boolean;
  session: Session | null;
  // Trades a pairing code for a token, checks it, and saves the session.
  pair: (pairing: Pairing) => Promise<void>;
  signOut: () => Promise<void>;
};

const SessionContext = createContext<SessionContextValue | null>(null);

export function SessionProvider({ children }: { children: ReactNode }) {
  const [ready, setReady] = useState(false);
  const [session, setSession] = useState<Session | null>(null);

  // Read the saved session once at launch.
  useEffect(() => {
    (async () => {
      try {
        const raw = await SecureStore.getItemAsync(SESSION_KEY);
        if (raw) setSession(JSON.parse(raw) as Session);
      } finally {
        setReady(true);
      }
    })();
  }, []);

  const pair = useCallback(async (pairing: Pairing) => {
    // The code is used once. A failure here means the code is spent, so show a fresh one from the Mac.
    const http = new ConvexHttpClient(pairing.deploymentURL);
    const claimed = await http.mutation(tokensClaim, { code: pairing.code });
    // phone:me checks the token and tells us the backend's API version.
    const me: Me = await http.query(phoneMe, { token: claimed.token });
    const next: Session = {
      deploymentURL: pairing.deploymentURL,
      token: claimed.token,
      expiresAt: claimed.expiresAt,
      name: me.name,
      apiVersion: me.apiVersion,
    };
    await SecureStore.setItemAsync(SESSION_KEY, JSON.stringify(next));
    setSession(next);
  }, []);

  const signOut = useCallback(async () => {
    await SecureStore.deleteItemAsync(SESSION_KEY);
    setSession(null);
  }, []);

  const value = useMemo(() => ({ ready, session, pair, signOut }), [ready, session, pair, signOut]);

  // A Convex client only exists while paired, so the live queries never run without a token.
  const client = useMemo(() => (session ? new ConvexReactClient(session.deploymentURL) : null), [session]);

  if (!client || !session) return <SessionContext.Provider value={value}>{children}</SessionContext.Provider>;
  return (
    <ConvexProvider client={client}>
      <LiveSession value={value} session={session}>{children}</LiveSession>
    </ConvexProvider>
  );
}

// The Keychain version dates from pairing. Follow backend upgrades without
// recreating the client or blocking the app while the phone reconnects.
function LiveSession({ value, session, children }: {
  value: SessionContextValue;
  session: Session;
  children: ReactNode;
}) {
  const me = useResult({ query: phoneMe, args: { token: session.token } });
  const apiVersion = me.status === 'success' ? me.data.apiVersion : session.apiVersion;
  const current = useMemo(() => apiVersion === session.apiVersion
    ? value
    : { ...value, session: { ...session, apiVersion } }, [value, session, apiVersion]);
  return <SessionContext.Provider value={current}>{children}</SessionContext.Provider>;
}

export function useSession(): SessionContextValue {
  const value = useContext(SessionContext);
  if (!value) throw new Error('useSession must be used inside SessionProvider');
  return value;
}

// For screens that only render once paired: returns the session, or throws
// so a missing token never reaches a phone function.
export function usePairedSession(): Session {
  const { session } = useSession();
  if (!session) throw new Error('Not paired. Pair this iPhone with your Mac first.');
  return session;
}