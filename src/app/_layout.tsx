// Root layout: the saved session, the live Convex client, and the stack of screens.
import { useCallback, useState } from 'react';
import { View } from 'react-native';
import { Stack } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SessionProvider, useSession } from '../lib/session';
import { UiStyleProvider } from '../lib/ui-style';
import { AppErrorBoundary } from '../components/AppErrorBoundary';
import { BearLoader } from '../components/BearLoader';
import { theme } from '../lib/theme';

export default function RootLayout() {
  return (
    <SessionProvider>
      <UiStyleProvider>
        <RootStack />
      </UiStyleProvider>
    </SessionProvider>
  );
}

function RootStack() {
  const { ready, signOut } = useSession();
  const [loading, setLoading] = useState(true);
  const finishLoading = useCallback(() => setLoading(false), []);

  // The bear sits on top until the Keychain is read, so a paired phone never flashes the pairing screen.
  return (
    <View style={{ flex: 1, backgroundColor: '#000000' }}>
      {ready ? <AppStack onSignOut={signOut} /> : null}
      {loading ? <BearLoader done={ready} onFinish={finishLoading} /> : <StatusBar style="dark" />}
    </View>
  );
}

function AppStack({ onSignOut }: { onSignOut: () => Promise<void> }) {
  return (
    <AppErrorBoundary onSignOut={onSignOut}>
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
        <Stack.Screen name="new-thread" options={{ title: 'New thread' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
      </Stack>
    </AppErrorBoundary>
  );
}
