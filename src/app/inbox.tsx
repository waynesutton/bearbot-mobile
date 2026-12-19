// Inbox: your threads, live from the Mac's mirror. Threads that need you come first.
// In the bot view, the screen is a grid of projects instead, and each one opens its own threads.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { useQuery } from 'convex/react';
import { phoneProjects, phoneThreads } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { useUiStyle } from '../lib/ui-style';
import { BotGrid } from '../components/BotGrid';
import { ThreadList } from '../components/ThreadList';
import { Icon } from '../components/Icon';
import { PressableScale } from '../components/PressableScale';
import { theme, space } from '../lib/theme';

export default function InboxScreen() {
  const session = usePairedSession();
  const { style } = useUiStyle();
  const bot = style === 'bot';

  const threads = useQuery(phoneThreads, { token: session.token, view: 'inbox' });
  // Projects are only asked for in the bot view, so the classic list makes no extra calls.
  const projects = useQuery(phoneProjects, bot ? { token: session.token } : 'skip');

  return (
    <View style={styles.wrap}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <View style={styles.headerLinks}>
              <Pressable accessibilityRole="link" onPress={() => router.push('/runners')}>
                <Text style={styles.headerLink}>Runners</Text>
              </Pressable>
              <Pressable accessibilityRole="link" onPress={() => router.push('/settings')}>
                <Text style={styles.headerLink}>Settings</Text>
              </Pressable>
              <PressableScale accessibilityRole="button" accessibilityLabel="New thread" hitSlop={12} onPress={() => router.push('/new-thread')}>
                <Icon
                  name="square.and.pencil"
                  size={22}
                  color={theme.ink}
                  fallback={
                    <View style={styles.newThread}>
                      <Text style={styles.newThreadText}>+</Text>
                    </View>
                  }
                />
              </PressableScale>
            </View>
          ),
        }}
      />
      {bot ? (
        <BotGrid projects={projects} threads={threads} />
      ) : (
        <ThreadList threads={threads} empty="No threads yet. Tap the new thread button at the top to start one." />
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  headerLinks: { flexDirection: 'row', alignItems: 'center', gap: space.md },
  newThread: { width: 28, height: 28, borderRadius: 14, backgroundColor: theme.inverse, alignItems: 'center', justifyContent: 'center' },
  newThreadText: { color: theme.inverseInk, fontSize: 20, lineHeight: 22, fontWeight: '500' },
  headerLink: { color: theme.ink, fontSize: 16 },
});
