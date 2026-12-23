// The bot view's home: every project as a bot in a grid or list, plus a
// "No project" bot for threads that aren't in one. Tapping a bot opens its threads.
import { FlatList, Image, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { ProjectRow, ThreadRow } from '../lib/api';
import { projectKey } from '../lib/accent';
import { PressableScale } from './PressableScale';
import { anchorOf } from './GlassMenu';
import { useProjectMenu } from './ProjectMenu';
import { theme, useEdge, radius, space } from '../lib/theme';
import { useAccent } from '../lib/use-accent';

// The id the project screen uses for threads that are in no project.
export const NO_PROJECT = 'none';

export function inNoProject(t: ThreadRow): boolean {
  return !t.projects?.length;
}

type Tile = {
  key: string;
  title: string;
  imageUrl?: string;
  // Open threads in the inbox that need you.
  needsYou: number;
  runnerId?: string;
  id: string;
};

export function BotGrid({ projects, threads, list = false, bottomSpace = 0, topSpace = 0 }: { list?: boolean; projects: ProjectRow[] | undefined; threads: ThreadRow[] | undefined; bottomSpace?: number; topSpace?: number }) {
  if (projects === undefined || threads === undefined) return <Text style={styles.empty}>Loading projects</Text>;

  // A project id can repeat across runners, so count per runner and id.
  const needs = new Map<string, number>();
  for (const t of threads) {
    if (!t.needsYou) continue;
    for (const p of t.projects ?? []) {
      const k = `${t.runnerId}:${p.id}`;
      needs.set(k, (needs.get(k) ?? 0) + 1);
    }
  }

  const tiles: Tile[] = projects.map((p) => {
    const key = `${p.runnerId}:${p.id}`;
    return { key, title: p.title, imageUrl: p.icon?.url, needsYou: needs.get(key) ?? 0, runnerId: p.runnerId, id: p.id };
  });
  const loose = threads.filter(inNoProject);
  if (loose.length) {
    tiles.push({ key: NO_PROJECT, title: 'No project', needsYou: loose.filter((t) => t.needsYou).length, id: NO_PROJECT });
  }

  return (
    <FlatList
      key={list ? 'list' : 'grid'}
      data={tiles}
      keyExtractor={(t) => t.key}
      numColumns={list ? 1 : 3}
      contentContainerStyle={tiles.length ? [styles.grid, list && styles.list, { paddingTop: topSpace, paddingBottom: space.lg + bottomSpace }] : styles.emptyWrap}
      columnWrapperStyle={list ? undefined : styles.gridRow}
      ListEmptyComponent={<Text style={styles.empty}>No projects yet. Start a thread with the new thread button at the top.</Text>}
      renderItem={({ item }) => <Bot list={list} tile={item} />}
    />
  );
}

// The round bot: the project's picture when it has one, otherwise its first letter.
function Bot({ tile, list }: { tile: Tile; list: boolean }) {
  const accent = useAccent(tile.runnerId ? [projectKey(tile.runnerId, tile.id)] : []);
  const { bg } = useEdge();
  const loose = tile.id === NO_PROJECT;
  const glyph = (tile.title.trim().charAt(0) || '?').toUpperCase();
  const openMenu = useProjectMenu();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={tile.needsYou ? `${tile.title}, ${tile.needsYou} need you` : tile.title}
      style={list ? styles.row : styles.bot}
      // Hold a bot for its menu. The No project bot has none.
      onLongPress={tile.runnerId ? (e) => openMenu({ id: tile.id, runnerId: tile.runnerId!, title: tile.title }, anchorOf(e), true) : undefined}
      onPress={() =>
        router.push({ pathname: '/project', params: { id: tile.id, title: tile.title, ...(tile.runnerId ? { runnerId: tile.runnerId } : {}) } })
      }
    >
      <View>
        <View style={[styles.avatar, { backgroundColor: accent.mine }, list && styles.small, loose && styles.avatarLoose]}>
          {tile.imageUrl ? <Image source={{ uri: tile.imageUrl }} style={list ? styles.small : styles.avatarImage} /> : <Text style={[styles.avatarText, { color: accent.mineInk }, list && styles.smallText, loose && styles.avatarTextLoose]}>{loose ? '···' : glyph}</Text>}
        </View>
        {tile.needsYou ? (
          <View style={[styles.badge, { borderColor: bg }]}>
            <Text style={styles.badgeText}>{tile.needsYou > 9 ? '9+' : tile.needsYou}</Text>
          </View>
        ) : null}
      </View>
      <Text style={list ? styles.rowName : styles.botName} numberOfLines={list ? 2 : 1}>
        {tile.title}
      </Text>
    </PressableScale>
  );
}

const AVATAR = 76;

const styles = StyleSheet.create({
  grid: { paddingHorizontal: space.sm, paddingTop: space.lg, paddingBottom: space.lg, gap: space.lg },
  list: { gap: 0, paddingHorizontal: space.md },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingVertical: space.sm },
  rowName: { flex: 1, fontSize: 17, fontWeight: '500', color: theme.ink },
  small: { width: 44, height: 44, borderRadius: 22 },
  smallText: { fontSize: 18 },
  gridRow: { justifyContent: 'flex-start' },
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15 },
  emptyWrap: { flexGrow: 1, justifyContent: 'center' },
  // A third of the row each, so a short last row still lines up under the others.
  bot: { width: '33.333%', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarLoose: { backgroundColor: theme.surface },
  avatarImage: { width: AVATAR, height: AVATAR },
  avatarText: { fontSize: 28, fontWeight: '700' },
  avatarTextLoose: { color: theme.ink },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: radius.pill,
    backgroundColor: theme.attention,
    borderWidth: 2,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: theme.inverseInk, fontSize: 12, fontWeight: '700' },
  botName: { fontSize: 14, color: theme.ink, textAlign: 'center' },
});
