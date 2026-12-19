import { useState } from 'react';
import { FlatList, Modal, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { router } from 'expo-router';
import type { ThreadRow, ProjectRow } from '../lib/api';
import { useHomePins, useProjectStars } from '../lib/home-pins';
import { homeGroups } from '../lib/home-groups';
import { theme, space } from '../lib/theme';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

const shortcuts = [
  { name: 'Pinned', icon: 'pin.fill', empty: 'Pin a thread or project from its menu to find it here.' },
  { name: 'Starred', icon: 'star.fill', empty: 'Star a thread or project from its menu to find it here.' },
  { name: 'Running', icon: 'play.fill', empty: 'No threads are running.' },
] as const;

type Shortcut = typeof shortcuts[number];
type Item = ReturnType<typeof homeGroups>['Pinned'][number];

export function HomeShortcuts({ projects, threads }: { projects: ProjectRow[]; threads: ThreadRow[] }) {
  const { pins } = useHomePins();
  const { stars } = useProjectStars();
  const [selected, setSelected] = useState<Shortcut | null>(null);
  const { width, fontScale } = useWindowDimensions();
  const groups = homeGroups(projects, threads, pins, stars);
  const stacked = width / fontScale < 380;

  function open(item: Item) {
    setSelected(null);
    if ('project' in item) {
      const { id, title, runnerId } = item.project;
      router.push({ pathname: '/project', params: { id, title, runnerId } });
    } else {
      router.push({ pathname: '/thread/[id]', params: { id: item.thread.threadId } });
    }
  }

  return (
    <View style={styles.strip}>
      {shortcuts.map(shortcut => {
        const count = groups[shortcut.name].length;
        return (
          <PressableScale key={shortcut.name} accessibilityRole="button" accessibilityLabel={`${shortcut.name}, ${count}`}
            onPress={() => setSelected(shortcut)} style={[styles.button, stacked && styles.stacked]}>
            <Icon name={shortcut.icon} size={15} color={theme.ink} fallback={null} />
            <Text style={styles.label}>{shortcut.name}<Text style={styles.count}>  {count}</Text></Text>
          </PressableScale>
        );
      })}
      <Modal visible={!!selected} presentationStyle="pageSheet" animationType="slide" onRequestClose={() => setSelected(null)}>
        {selected && (
          <View style={styles.sheet}>
            <View style={styles.header}>
              <Text accessibilityRole="header" style={styles.heading}>{selected.name}</Text>
              <PressableScale accessibilityRole="button" onPress={() => setSelected(null)} style={styles.done}>
                <Text style={styles.label}>Done</Text>
              </PressableScale>
            </View>
            <FlatList<Item>
              data={groups[selected.name]}
              keyExtractor={item => item.key}
              contentContainerStyle={styles.content}
              ListEmptyComponent={<Text style={styles.detail}>{selected.empty}</Text>}
              renderItem={({ item }) => (
                <PressableScale accessibilityRole="button" style={styles.row} onPress={() => open(item)}>
                  <Icon name={'project' in item ? 'folder' : 'bubble.left'} size={19} color={theme.ink} fallback={null} />
                  <View style={styles.copy}>
                    <Text style={styles.title}>{item.title}</Text>
                    <Text style={styles.detail}>{'project' in item ? 'Project' : ['Thread', ...item.thread.projects?.map(p => p.title) ?? []].join(' · ')}</Text>
                  </View>
                  <Icon name="chevron.right" size={13} color={theme.muted} fallback={null} />
                </PressableScale>
              )}
            />
          </View>
        )}
      </Modal>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { flexDirection: 'row', flexShrink: 0, marginBottom: space.lg, marginHorizontal: space.md, paddingBottom: space.xs, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.line },
  button: { flex: 1, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', minHeight: 44, gap: space.xs },
  stacked: { flexDirection: 'column', paddingVertical: space.xs },
  label: { fontSize: 14, fontWeight: '600', color: theme.ink, flexShrink: 1, textAlign: 'center' },
  count: { fontWeight: '400', color: theme.muted, fontVariant: ['tabular-nums'] },
  sheet: { flex: 1, backgroundColor: theme.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, paddingVertical: space.sm },
  heading: { fontSize: 24, fontWeight: '600', color: theme.ink },
  done: { minHeight: 44, minWidth: 44, justifyContent: 'center' },
  content: { paddingHorizontal: space.md, paddingBottom: 48 },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.md, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: theme.line },
  copy: { flex: 1, gap: 4 },
  title: { fontSize: 17, fontWeight: '500', color: theme.ink },
  detail: { fontSize: 14, color: theme.muted },
});
