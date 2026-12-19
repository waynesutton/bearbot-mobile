import { useQuery } from 'convex/react';
import { ScrollView, Pressable, Text } from 'react-native';
import { phoneThreads } from '../lib/api';
import { theme, space } from '../lib/theme';

export function ThreadMentions({ token, value, onChange, current, caret }: {
  token: string; value: string; onChange: (value: string) => void; current?: string; caret?: number;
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
  return <ScrollView horizontal keyboardShouldPersistTaps="always" style={{ flexGrow: 0 }} contentContainerStyle={{ gap: space.sm }}>
    {hits.slice(0, 20).map(t => <Pressable key={t.threadId} accessibilityRole="button" style={{ padding: space.sm, maxWidth: 215, backgroundColor: theme.surface, borderRadius: 12 }}
      onPress={() => onChange(before.slice(0, before.lastIndexOf('#')) + `[${t.title.replace(/[\[\]\n]/g, ' ')}](thread:${t.threadId}) ` + after)}>
      <Text numberOfLines={1} style={{ color: theme.ink }}>#{t.title}</Text>
      <Text numberOfLines={1} style={{ color: theme.muted }}>{t.projects?.[0]?.title ?? t.cwd}</Text>
    </Pressable>)}
  </ScrollView>;
}
