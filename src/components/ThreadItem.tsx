// One row in a thread list: title, age, the agent's current work or last reply, and a Needs you tag.
// Shared by the classic inbox and the bot view, so both look the same.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { ThreadRow } from '../lib/api';
import { theme, radius, space, timeAgo } from '../lib/theme';

export function ThreadItem({ thread }: { thread: ThreadRow }) {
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
});
