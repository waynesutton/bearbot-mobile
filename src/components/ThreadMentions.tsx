import { useQuery } from 'convex/react';
import { ScrollView, Pressable, StyleSheet, Text, type StyleProp, type ViewStyle } from 'react-native';
import { phoneThreads } from '../lib/api';
import { theme, space, radius } from '../lib/theme';

export function ThreadMentions({ token, value, onChange, current, caret, style }: {
  token: string; value: string; onChange: (value: string) => void; current?: string; caret?: number;
  // Spacing from the screen that hosts the row. The row bleeds to the edges, so pass padding, not margin, for the sides.
  style?: StyleProp<ViewStyle>;
}) {
  const end = Math.min(caret ?? value.length, value.length);
  const before = value.slice(0, end);
  const after = value.slice(end);
  const match = /(?:^|\s)#([^#\s]*)$/.exec(before);
  const query = match?.[1].toLowerCase();
  const inbox = useQuery(phoneThreads, match ? { token, view: 'inbox' } : 'skip');
  const sleeping = useQuery(phoneThreads, match ? { token, view: 'hibernating' } : 'skip');
  const archive = useQuery(phoneThreads, query ? { token, view: 'den' } : 'skip');
  if (query === undefined) return null;
  const active = [...(inbox ?? []), ...(sleeping ?? [])].sort((a,b) => b.lastActivityMs - a.lastActivityMs);
  const hits = [...active, ...(archive ?? [])].filter(t => t.threadId !== current &&
    (t.title.toLowerCase().includes(query) || t.cwd?.toLowerCase().includes(query) || t.threadId.startsWith(query)));
  if (!hits.length) return null;
  // A scroll view shrinks by default, which let a full screen squeeze the row and cut off each chip's second line.
  return <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="always" style={styles.row} contentContainerStyle={[styles.chips, style]}>
    {hits.slice(0, 20).map(t => <Pressable key={t.threadId} accessibilityRole="button" style={styles.chip}
      onPress={() => onChange(before.slice(0, before.lastIndexOf('#')) + `[${t.title.replace(/[\[\]\n]/g, ' ')}](thread:${t.threadId}) ` + after)}>
      <Text numberOfLines={1} style={styles.title}>#{t.title}</Text>
      <Text numberOfLines={1} style={styles.where}>{t.projects?.[0]?.title ?? t.cwd}</Text>
    </Pressable>)}
  </ScrollView>;
}

const styles = StyleSheet.create({
  row: { flexGrow: 0, flexShrink: 0 },
  chips: { gap: space.sm },
  chip: { maxWidth: 240, paddingHorizontal: space.md - 2, paddingVertical: space.sm, gap: 2, backgroundColor: theme.surface, borderRadius: radius.md },
  title: { fontSize: 15, fontWeight: '500', color: theme.ink },
  where: { fontSize: 13, color: theme.muted },
});
