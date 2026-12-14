// Root layout: the saved session, the live Convex client, and the stack of screens.
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SessionProvider, useSession } from '../lib/session';
import { UiStyleProvider } from '../lib/ui-style';
import { AppErrorBoundary } from '../components/AppErrorBoundary';
import { theme } from '../lib/theme';

export default function RootLayout() {
  return (
    <SessionProvider>
      <UiStyleProvider>
        <RootStack />
      </UiStyleProvider>
      <StatusBar style="dark" />
    </SessionProvider>
  );
}

function RootStack() {
  const { ready, signOut } = useSession();
  // Wait for the Keychain read so a paired phone never flashes the pairing screen.
  if (!ready) return null;

  return (
    <AppErrorBoundary onSignOut={signOut}>
      <Stack
        screenOptions={{
          headerTintColor: theme.ink,
          headerStyle: { backgroundColor: theme.bg },
          headerTitleStyle: { color: theme.ink, fontWeight: '700' },
          contentStyle: { backgroundColor: theme.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="pair" options={{ title: 'Pair with your Mac', headerBackVisible: false }} />
        <Stack.Screen name="inbox" options={{ title: 'Threadbear' }} />
        <Stack.Screen name="thread/[id]" options={{ title: 'Thread' }} />
        <Stack.Screen name="runners" options={{ title: 'Runners' }} />
        <Stack.Screen name="cloud-new" options={{ title: 'New cloud thread' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      </Stack>
    </AppErrorBoundary>
  );
}
