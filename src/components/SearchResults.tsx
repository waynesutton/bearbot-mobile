// What the inbox search finds: projects by name, and threads by Convex full
// text search on the backend, which looks at titles, the thread's search
// words, its last reply and every message in it.
import { useEffect, useState } from 'react';
import { FlatList, StyleSheet, Text } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from 'convex/react';
import { phoneProjects, phoneSearch, type ProjectRow, type ThreadRow } from '../lib/api';
import { PressableScale } from './PressableScale';
import { ThreadItem } from './ThreadItem';
import { theme, space } from '../lib/theme';

// Wait for a pause in typing before asking the backend.
const PAUSE_MS = 250;

type Item = { kind: 'heading'; key: string; title: string } | { kind: 'project'; key: string; project: ProjectRow } | { kind: 'thread'; key: string; thread: ThreadRow };

export function SearchResults({ token, text, topSpace, bottomSpace }: { token: string; text: string; topSpace: number; bottomSpace: number }) {
  const typed = text.trim();
  const [asked, setAsked] = useState('');

  useEffect(() => {
    const id = setTimeout(() => setAsked(typed), PAUSE_MS);
    return () => clearTimeout(id);
  }, [typed]);

  const projects = useQuery(phoneProjects, { token });
  const threads = useQuery(phoneSearch, asked ? { token, text: asked, everywhere: true } : 'skip');

  const words = typed.toLowerCase();
  const matching = words ? (projects ?? []).filter((p) => !p.archived && p.title.toLowerCase().includes(words)) : [];
  // Still waiting on the pause, or on the backend's answer for what's typed now.
  const searching = Boolean(words) && (asked !== typed || threads === undefined);

  const items: Item[] = [];
  if (matching.length) {
    items.push({ kind: 'heading', key: 'h-projects', title: 'Projects' });
    for (const p of matching) items.push({ kind: 'project', key: `p-${p.runnerId}/${p.id}`, project: p });
  }
  if (words && threads?.length) {
    items.push({ kind: 'heading', key: 'h-threads', title: 'Threads' });
    for (const t of threads) items.push({ kind: 'thread', key: `t-${t.threadId}`, thread: t });
  }

  return (
    <FlatList
      style={styles.wrap}
      data={items}
      keyExtractor={(i) => i.key}
      keyboardShouldPersistTaps="handled"
      contentContainerStyle={[{ paddingTop: topSpace, paddingBottom: bottomSpace }, !items.length && styles.emptyWrap]}
      ListEmptyComponent={<Text style={styles.empty}>{!words ? 'Find a thread by its title, or by anything said in it.' : searching ? 'Searching' : `Nothing found for "${typed}".`}</Text>}
      renderItem={({ item }) => {
        if (item.kind === 'heading') return <Text style={styles.heading}>{item.title}</Text>;
        if (item.kind === 'thread') return <ThreadItem thread={item.thread} />;
        const p = item.project;
        return (
          <PressableScale accessibilityRole="button" style={styles.project} onPress={() => router.push({ pathname: '/project', params: { id: p.id, title: p.title, runnerId: p.runnerId } })}>
            <Text style={styles.projectTitle} numberOfLines={1}>
              {p.title}
            </Text>
            <Text style={styles.projectCount}>
              {p.threadCount} {p.threadCount === 1 ? 'thread' : 'threads'}
            </Text>
          </PressableScale>
        );
      }}
    />
  );
}

const styles = StyleSheet.create({
  // Covers the inbox's lists while a search is open.
  wrap: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: theme.bg },
  emptyWrap: { flexGrow: 1, alignItems: 'center' },
  empty: { color: theme.muted, textAlign: 'center', paddingHorizontal: space.lg, paddingTop: space.lg, fontSize: 15, lineHeight: 21 },
  heading: { fontSize: 13, fontWeight: '600', color: theme.muted, paddingHorizontal: space.md, paddingTop: space.md, paddingBottom: space.xs },
  project: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, paddingHorizontal: space.md, paddingVertical: 12 },
  projectTitle: { flexShrink: 1, fontSize: 16, fontWeight: '600', color: theme.ink },
  projectCount: { fontSize: 13, color: theme.muted },
});
