// One row in a thread list: a status mark, title, age, the agent's current work or last reply, and a Needs you tag.
// Shared by the classic inbox and the bot view, so both look the same.
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { activityLabel } from '../lib/activity';
import type { ThreadRow } from '../lib/api';
import { theme, radius, space, timeAgo } from '../lib/theme';
import { useAccent } from '../lib/use-accent';
import { projectKey } from '../lib/accent';
import { haptic } from '../lib/motion';
import { PulseDot } from './PulseDot';
import { plainPreview } from '../lib/markdown';

// The status mark's column. Every title starts after it, so rows line up
// whether or not they have a mark.
export const THREAD_GUTTER = 18;

// `find` opens the thread at those words.
export function ThreadItem({ thread, find }: { thread: ThreadRow; find?: string }) {
  const projects = (thread.projects ?? []).map((p) => projectKey(thread.runnerId, p.id));
  const accent = useAccent(projects);
  const activity = activityLabel(thread);
  const running = Boolean(activity);
  return (
    <Pressable
      accessibilityRole="button"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => {
        haptic.tap();
        router.push({ pathname: '/thread/[id]', params: { id: thread.threadId, ...(projects.length ? { projects: projects.join(',') } : {}), ...(find ? { find } : {}) } });
      }}
    >
      {/* A breathing dot while the agent runs, a solid dot for unread. */}
      <View style={styles.gutter}>
        {running ? <PulseDot /> : thread.unread ? <View style={[styles.dot, { backgroundColor: accent.fill }]} /> : null}
      </View>
      <View style={styles.body}>
        <View style={styles.rowTop}>
          <Text style={[styles.title, !thread.unread && styles.titleRead]} numberOfLines={1}>
            {thread.title || 'Untitled thread'}
          </Text>
          <Text style={styles.time}>{timeAgo(thread.lastActivityAt)}</Text>
        </View>
        <Text style={[styles.preview, running && styles.previewRunning]} numberOfLines={2}>
          {thread.archivedAt ? 'Archived. ' : thread.snoozedUntil || thread.snoozedUntilRestart ? 'Hibernating. ' : ''}
          {thread.working?.trim() || (thread.waitState && activity) || plainPreview(thread.preview) || activity}
        </Text>
        {thread.needsYou ? <Text style={styles.badge}>Needs you</Text> : null}
      </View>
    </Pressable>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', paddingLeft: space.sm, paddingRight: space.md, paddingVertical: 14 },
  pressed: { backgroundColor: theme.surface },
  // As tall as the title's line, so the mark sits level with it.
  gutter: { width: THREAD_GUTTER, height: 22, alignItems: 'center', justifyContent: 'center' },
  body: { flex: 1, gap: 4, paddingLeft: space.xs },
  rowTop: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 8, height: 8, borderRadius: 4 },
  title: { flex: 1, fontSize: 17, lineHeight: 22, fontWeight: '700', color: theme.ink, letterSpacing: -0.2 },
  titleRead: { fontWeight: '500' },
  time: { fontSize: 13, color: theme.muted, fontVariant: ['tabular-nums'] },
  preview: { fontSize: 14, color: theme.muted, lineHeight: 20 },
  previewRunning: { color: theme.ink },
  badge: {
    alignSelf: 'flex-start',
    marginTop: space.xs,
    paddingHorizontal: space.sm,
    paddingVertical: 4,
    borderRadius: radius.pill,
    backgroundColor: theme.attention,
    color: theme.inverseInk,
    fontSize: 12,
    fontWeight: '600',
    overflow: 'hidden',
  },
});
