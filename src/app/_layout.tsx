// Root layout: the saved session, the live Convex client, and the stack of screens.
import { useColorScheme, View } from 'react-native';
import { DarkTheme, DefaultTheme, Stack, ThemeProvider } from 'expo-router';
import { StatusBar } from 'expo-status-bar';
import { SessionProvider, useSession } from '../lib/session';
import { UiStyleProvider } from '../lib/ui-style';
import { AppErrorBoundary } from '../components/AppErrorBoundary';
import { MenuProvider } from '../components/GlassMenu';
import { BearLoader, LAUNCH_BG } from '../components/BearLoader';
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
  const scheme = useColorScheme();

  // The bear stays until the Keychain is read, so a paired phone never flashes the pairing screen.
  return (
    <View style={{ flex: 1, backgroundColor: LAUNCH_BG }}>
      {ready ? <AppStack onSignOut={signOut} /> : null}
      {ready ? <StatusBar style={scheme === 'dark' ? 'light' : 'dark'} /> : <BearLoader />}
    </View>
  );
}

function AppStack({ onSignOut }: { onSignOut: () => Promise<void> }) {
  // The header's own buttons and glass take light or dark from this theme. Colors come from theme.ts.
  const dark = useColorScheme() === 'dark';
  return (
    <ThemeProvider value={dark ? DarkTheme : DefaultTheme}>
    <AppErrorBoundary onSignOut={onSignOut}>
      <MenuProvider>
      <Stack
        screenOptions={{
          headerTintColor: theme.ink,
          headerStyle: { backgroundColor: theme.bg },
          headerTitleStyle: { color: theme.ink, fontWeight: '700' },
          // Screens own the status bar on iOS, so the StatusBar component alone leaves the clock black.
          statusBarStyle: dark ? 'light' : 'dark',
          contentStyle: { backgroundColor: theme.bg },
        }}
      >
        <Stack.Screen name="index" options={{ headerShown: false }} />
        <Stack.Screen name="pair" options={{ title: 'Pair with your Mac', headerBackVisible: false }} />
        <Stack.Screen name="inbox" options={{ title: 'Bearbot', headerShown: false }} />
        {/* iOS 26 lets a swipe right anywhere go back, which took the row's swipe to hibernate. Here, back is from the left edge only. */}
        <Stack.Screen name="project" options={{ title: 'Project', headerShown: false, fullScreenGestureEnabled: false }} />
        <Stack.Screen name="project-info" options={{ title: 'Highlights', headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }} />
        <Stack.Screen name="highlights" options={{ title: 'Highlights', headerBackButtonDisplayMode: 'minimal', headerShadowVisible: false }} />
        <Stack.Screen name="tasks" options={{ title: 'Tasks', headerShadowVisible: false }} />
        <Stack.Screen name="task" options={{ title: 'Task', headerShadowVisible: false }} />
        <Stack.Screen name="thread/[id]" options={{ title: 'Thread', headerShown: false }} />
        <Stack.Screen name="runners" options={{ title: 'Runners' }} />
        <Stack.Screen name="cloud-new" options={{ title: 'New cloud thread' }} />
        <Stack.Screen name="new-thread" options={{ title: 'New thread' }} />
        <Stack.Screen name="prints" options={{ title: 'Prints and files' }} />
        <Stack.Screen name="settings" options={{ title: 'Settings' }} />
        <Stack.Screen name="color" options={{ title: 'App color' }} />
        <Stack.Screen name="project-colors" options={{ title: 'Project colors' }} />
        <Stack.Screen name="header-icons" options={{ title: 'Header icons' }} />
      </Stack>
      </MenuProvider>
    </AppErrorBoundary>
    </ThemeProvider>
  );
}
