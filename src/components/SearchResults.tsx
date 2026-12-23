// The inbox search. Before you type it lists your projects, and tabs at the top
// narrow it to projects or threads. Threads come from Convex full text search
// on the backend, which looks at titles, the thread's search words, its last
// reply and every message in it. Projects match by name.
import { useEffect, useState } from 'react';
import { FlatList, Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from 'convex/react';
import { phoneProjects, phoneSearch, type ProjectRow, type ThreadRow } from '../lib/api';
import { haptic } from '../lib/motion';
import { PressableScale } from './PressableScale';
import { ThreadItem } from './ThreadItem';
import { projectKey } from '../lib/accent';
import { theme, radius, space } from '../lib/theme';
import { useAccent } from '../lib/use-accent';

// Wait for a pause in typing before asking the backend.
const PAUSE_MS = 250;

const TABS = ['All', 'Projects', 'Threads'] as const;
type Tab = (typeof TABS)[number];

type Item = { kind: 'heading'; key: string; title: string } | { kind: 'project'; key: string; project: ProjectRow } | { kind: 'thread'; key: string; thread: ThreadRow };

// topInset is the status bar's height: the tabs sit just under it.
export function SearchResults({ token, text, topInset, bottomSpace }: { token: string; text: string; topInset: number; bottomSpace: number }) {
  const accent = useAccent();
  const typed = text.trim();
  const [asked, setAsked] = useState('');
  const [tab, setTab] = useState<Tab>('All');

  useEffect(() => {
    const id = setTimeout(() => setAsked(typed), PAUSE_MS);
    return () => clearTimeout(id);
  }, [typed]);

  const projects = useQuery(phoneProjects, { token });
  const wantThreads = tab !== 'Projects';
  const threads = useQuery(phoneSearch, asked && wantThreads ? { token, text: asked, everywhere: true } : 'skip');

  const words = typed.toLowerCase();
  const open = (projects ?? []).filter((p) => !p.archived);
  // With nothing typed, every project shows. Typing narrows them by name.
  const matching = tab === 'Threads' ? [] : words ? open.filter((p) => p.title.toLowerCase().includes(words)) : open;
  const found = wantThreads && words ? (threads ?? []) : [];
  // Still waiting on the pause, or on the backend's answer for what's typed now.
  const searching = wantThreads && Boolean(words) && (asked !== typed || threads === undefined);

  const items: Item[] = [];
  for (const p of matching) items.push({ kind: 'project', key: `p-${p.runnerId}/${p.id}`, project: p });
  if (found.length) {
    if (matching.length) items.push({ kind: 'heading', key: 'h-threads', title: 'Threads' });
    for (const t of found) items.push({ kind: 'thread', key: `t-${t.threadId}`, thread: t });
  }

  const nothing = projects === undefined ? 'Loading' : searching ? 'Searching' : words ? `Nothing found for "${typed}".` : tab === 'Threads' ? 'Type to find a thread by its title, or by anything said in it.' : 'No projects yet.';

  return (
    <View style={styles.wrap}>
      <FlatList
        data={items}
        keyExtractor={(i) => i.key}
        keyboardShouldPersistTaps="handled"
        contentContainerStyle={[{ paddingTop: topInset + TABS_HEIGHT, paddingBottom: bottomSpace }, !items.length && styles.emptyWrap]}
        ListEmptyComponent={<Text style={styles.empty}>{nothing}</Text>}
        ListFooterComponent={items.length && searching ? <Text style={styles.empty}>Searching threads</Text> : undefined}
        renderItem={({ item }) => {
          if (item.kind === 'heading') return <Text style={styles.heading}>{item.title}</Text>;
          if (item.kind === 'thread') return <ThreadItem thread={item.thread} />;
          return <ProjectLine project={item.project} />;
        }}
      />
      {/* The tabs float over the list, which scrolls under them. */}
      <View style={[styles.tabs, { paddingTop: topInset + space.xs }]}>
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.tabsRow}>
          {TABS.map((name) => {
            const on = name === tab;
            return (
              <PressableScale
                key={name}
                accessibilityRole="tab"
                accessibilityState={{ selected: on }}
                style={[styles.tab, on && { backgroundColor: accent.fill }]}
                onPress={() => {
                  if (!on) haptic.select();
                  setTab(name);
                }}
              >
                <Text style={[styles.tabText, on && { color: accent.ink }]}>{name}</Text>
              </PressableScale>
            );
          })}
        </ScrollView>
      </View>
    </View>
  );
}

// A project in the list: its round bot, its name, and what it is.
function ProjectLine({ project }: { project: ProjectRow }) {
  const accent = useAccent([projectKey(project.runnerId, project.id)]);
  const glyph = (project.title.trim().charAt(0) || '?').toUpperCase();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={`${project.title}, project`}
      style={styles.project}
      onPress={() => router.push({ pathname: '/project', params: { id: project.id, title: project.title, runnerId: project.runnerId } })}
    >
      <View style={[styles.avatar, { backgroundColor: accent.mine }]}>{project.icon?.url ? <Image source={{ uri: project.icon.url }} style={styles.avatarImage} /> : <Text style={[styles.avatarText, { color: accent.mineInk }]}>{glyph}</Text>}</View>
      <Text style={styles.projectTitle} numberOfLines={1}>
        {project.title}
      </Text>
      <Text style={styles.projectKind}>Project</Text>
    </PressableScale>
  );
}

const AVATAR = 44;
const TAB = 36;
// The tab row's height under the status bar, with its padding.
const TABS_HEIGHT = space.xs + TAB + space.sm;

const styles = StyleSheet.create({
  // Covers the inbox's lists while a search is open.
  wrap: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: theme.bg },
  tabs: { position: 'absolute', top: 0, left: 0, right: 0, paddingBottom: space.sm, backgroundColor: theme.bg },
  tabsRow: { paddingHorizontal: space.md, gap: space.xs + 2 },
  tab: { height: TAB, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: theme.surface, justifyContent: 'center' },
  tabText: { fontSize: 14, fontWeight: '600', color: theme.ink },
  emptyWrap: { flexGrow: 1, alignItems: 'center' },
  empty: { color: theme.muted, textAlign: 'center', paddingHorizontal: space.lg, paddingTop: space.lg, fontSize: 15, lineHeight: 21 },
  heading: { fontSize: 13, fontWeight: '600', color: theme.muted, paddingHorizontal: space.md, paddingTop: space.md, paddingBottom: space.xs },
  project: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingHorizontal: space.md, paddingVertical: 10 },
  avatar: { width: AVATAR, height: AVATAR, borderRadius: AVATAR / 2, alignItems: 'center', justifyContent: 'center', overflow: 'hidden' },
  avatarImage: { width: AVATAR, height: AVATAR },
  avatarText: { fontSize: 18, fontWeight: '600' },
  projectTitle: { flex: 1, fontSize: 17, color: theme.ink },
  projectKind: { fontSize: 13, color: theme.muted },
});
