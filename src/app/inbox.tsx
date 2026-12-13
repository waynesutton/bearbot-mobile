// Inbox: your threads, live from the Mac's mirror. Threads that need you come first.
import { FlatList, Pressable, StyleSheet, Text, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { useQuery } from 'convex/react';
import { phoneThreads, type ThreadRow } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { theme, radius, space, timeAgo } from '../lib/theme';

export default function InboxScreen() {
  const session = usePairedSession();
  const threads = useQuery(phoneThreads, { token: session.token, view: 'inbox' });

  // Needs-you threads first, then the most recent activity.
  const sorted = [...(threads ?? [])].sort((a, b) => {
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
            </View>
          ),
        }}
      />
      {threads === undefined ? (
        <Text style={styles.empty}>Loading threads</Text>
      ) : (
        <FlatList
          data={sorted}
          keyExtractor={(t) => t.threadId}
          contentContainerStyle={sorted.length ? undefined : styles.emptyWrap}
          ListEmptyComponent={<Text style={styles.empty}>No threads yet. Start one on your Mac.</Text>}
          renderItem={({ item }) => <ThreadItem thread={item} />}
          ItemSeparatorComponent={() => <View style={styles.separator} />}
        />
      )}
    </View>
  );
}

function ThreadItem({ thread }: { thread: ThreadRow }) {
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => router.push(`/thread/${encodeURIComponent(thread.threadId)}`)}
    >
      <View style={styles.rowTop}>
        {thread.unread ? <View style={styles.dot} /> : null}
        <Text style={styles.title} numberOfLines={1}>
          {thread.title || 'Untitled thread'}
        </Text>
        <Text style={styles.time}>{timeAgo(thread.lastActivityAt)}</Text>
      </View>
      <Text style={styles.preview} numberOfLines={2}>
        {thread.working || thread.preview}
      </Text>
      {thread.needsYou ? <Text style={styles.badge}>Needs you</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  headerLinks: { flexDirection: 'row', gap: space.md },
  headerLink: { color: theme.ink, fontSize: 16 },
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15 },
  emptyWrap: { flexGrow: 1, justifyContent: 'center' },
  row: { paddingHorizontal: space.md, paddingVertical: space.md, gap: space.xs },
  pressed: { backgroundColor: theme.surface },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: theme.ink },
  title: { flex: 1, fontSize: 16, fontWeight: '600', color: theme.ink },
  time: { fontSize: 13, color: theme.muted },
  preview: { fontSize: 14, color: theme.muted, lineHeight: 20 },
  badge: {
    alignSelf: 'flex-start',
    marginTop: space.xs,
    paddingHorizontal: space.sm,
    paddingVertical: 3,
    borderRadius: radius.sm,
    backgroundColor: theme.inverse,
    color: theme.inverseInk,
    fontSize: 12,
    fontWeight: '600',
    overflow: 'hidden',
  },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: theme.line, marginLeft: space.md },
});
