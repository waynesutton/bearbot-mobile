// Inbox: your threads, live from the Mac's mirror. Threads that need you come first.
// In the bot view, a row of projects sits on top and the list shows the picked project's threads.
import { useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { Stack, router } from 'expo-router';
import { useQuery } from 'convex/react';
import { phoneProjects, phoneProjectThreads, phoneThreads } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { useUiStyle } from '../lib/ui-style';
import { BotProjectHeader, BotStrip, projectKey } from '../components/BotStrip';
import { ThreadItem, THREAD_GUTTER } from '../components/ThreadItem';
import { Icon } from '../components/Icon';
import { PressableScale } from '../components/PressableScale';
import { EASE_IN_OUT_FN } from '../lib/motion';
import { theme, space } from '../lib/theme';

const rowMove = LinearTransition.duration(220).easing(EASE_IN_OUT_FN);

export default function InboxScreen() {
  const session = usePairedSession();
  const { style } = useUiStyle();
  const bot = style === 'bot';
  // The picked project's key, or null for All. Only the bot view uses it.
  const [pickedKey, setPickedKey] = useState<string | null>(null);

  const threads = useQuery(phoneThreads, { token: session.token, view: 'inbox' });
  // Projects are only asked for in the bot view, so the classic list makes no extra calls.
  const projects = useQuery(phoneProjects, bot ? { token: session.token } : 'skip');
  // A picked project that has gone (archived, or the list changed) falls back to All.
  const project = bot ? (projects?.find((p) => projectKey(p) === pickedKey) ?? null) : null;
  const projectThreads = useQuery(
    phoneProjectThreads,
    project ? { token: session.token, runnerId: project.runnerId, projectId: project.id } : 'skip',
  );

  const source = project ? projectThreads : threads;

  // Needs-you threads first, then the most recent activity.
  const sorted = [...(source ?? [])].sort((a, b) => {
    if (a.needsYou !== b.needsYou) return a.needsYou ? -1 : 1;
    return b.lastActivityMs - a.lastActivityMs;
  });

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
        <>
          <BotStrip projects={projects ?? []} pickedKey={project ? projectKey(project) : null} onPick={setPickedKey} />
          {project ? <BotProjectHeader project={project} /> : null}
        </>
      ) : null}
      {source === undefined ? (
        <Text style={styles.empty}>Loading threads</Text>
      ) : (
        <Animated.FlatList
          data={sorted}
          keyExtractor={(t) => t.threadId}
          // A thread that moves (it needs you now, or just got a reply) slides
          // to its new place instead of jumping, so you can follow it.
          itemLayoutAnimation={rowMove}
          contentContainerStyle={sorted.length ? undefined : styles.emptyWrap}
          ListEmptyComponent={
            <Text style={styles.empty}>{project ? 'No threads in this project yet.' : 'No threads yet. Tap the new thread button at the top to start one.'}</Text>
          }
          renderItem={({ item }) => <ThreadItem thread={item} />}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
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
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15 },
  emptyWrap: { flexGrow: 1, justifyContent: 'center' },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: theme.line, marginLeft: space.sm + THREAD_GUTTER + space.xs },
});
