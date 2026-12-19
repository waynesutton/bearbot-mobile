// The bot view's home: every project as a bot in a three-column grid, plus a
// "No project" bot for threads that aren't in one. Tapping a bot opens its threads.
import { FlatList, Image, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import type { ProjectRow, ThreadRow } from '../lib/api';
import { PressableScale } from './PressableScale';
import { useProjectMenu } from './ProjectMenu';
import { theme, radius, space, timeAgo } from '../lib/theme';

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

export function BotGrid({ projects, threads, bottomSpace = 0, topSpace = 0 }: { projects: ProjectRow[] | undefined; threads: ThreadRow[] | undefined; bottomSpace?: number; topSpace?: number }) {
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
      data={tiles}
      keyExtractor={(t) => t.key}
      numColumns={3}
      contentContainerStyle={tiles.length ? [styles.grid, { paddingTop: topSpace, paddingBottom: space.lg + bottomSpace }] : styles.emptyWrap}
      columnWrapperStyle={styles.gridRow}
      ListEmptyComponent={<Text style={styles.empty}>No projects yet. Start a thread with the new thread button at the top.</Text>}
      renderItem={({ item }) => <Bot tile={item} />}
    />
  );
}

// The round bot: the project's picture when it has one, otherwise its first letter.
function Bot({ tile }: { tile: Tile }) {
  const loose = tile.id === NO_PROJECT;
  const glyph = (tile.title.trim().charAt(0) || '?').toUpperCase();
  const openMenu = useProjectMenu();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={tile.needsYou ? `${tile.title}, ${tile.needsYou} need you` : tile.title}
      style={styles.bot}
      // Hold a bot for its menu. The No project bot has none.
      onLongPress={tile.runnerId ? () => openMenu({ id: tile.id, runnerId: tile.runnerId!, title: tile.title }) : undefined}
      onPress={() =>
        router.push({ pathname: '/project', params: { id: tile.id, title: tile.title, ...(tile.runnerId ? { runnerId: tile.runnerId } : {}) } })
      }
    >
      <View>
        <View style={[styles.avatar, loose && styles.avatarLoose]}>
          {tile.imageUrl ? <Image source={{ uri: tile.imageUrl }} style={styles.avatarImage} /> : <Text style={[styles.avatarText, loose && styles.avatarTextLoose]}>{loose ? '···' : glyph}</Text>}
        </View>
        {tile.needsYou ? (
          <View style={styles.badge}>
            <Text style={styles.badgeText}>{tile.needsYou > 9 ? '9+' : tile.needsYou}</Text>
          </View>
        ) : null}
      </View>
      <Text style={styles.botName} numberOfLines={1}>
        {tile.title}
      </Text>
    </PressableScale>
  );
}

// Title and activity for a project, above its threads.
export function BotProjectHeader({ project }: { project: ProjectRow }) {
  const last = project.lastActivityAt ?? project.updatedAt;
  const count = project.threadCount;
  return (
    <View style={styles.header}>
      <Text style={styles.headerMeta}>
        {count} {count === 1 ? 'thread' : 'threads'}  ·  Last activity {timeAgo(last)}
      </Text>
    </View>
  );
}

const AVATAR = 76;

const styles = StyleSheet.create({
  grid: { paddingHorizontal: space.sm, paddingTop: space.lg, paddingBottom: space.lg, gap: space.lg },
  gridRow: { justifyContent: 'flex-start' },
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15 },
  emptyWrap: { flexGrow: 1, justifyContent: 'center' },
  // A third of the row each, so a short last row still lines up under the others.
  bot: { width: '33.333%', alignItems: 'center', gap: space.sm, paddingHorizontal: space.xs },
  avatar: {
    width: AVATAR,
    height: AVATAR,
    borderRadius: AVATAR / 2,
    backgroundColor: theme.inverse,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarLoose: { backgroundColor: theme.surface },
  avatarImage: { width: AVATAR, height: AVATAR },
  avatarText: { fontSize: 28, fontWeight: '700', color: theme.inverseInk },
  avatarTextLoose: { color: theme.ink },
  badge: {
    position: 'absolute',
    right: -2,
    bottom: -2,
    minWidth: 24,
    height: 24,
    paddingHorizontal: 6,
    borderRadius: radius.pill,
    backgroundColor: theme.inverse,
    borderWidth: 2,
    borderColor: theme.bg,
    alignItems: 'center',
    justifyContent: 'center',
  },
  badgeText: { color: theme.inverseInk, fontSize: 12, fontWeight: '700' },
  botName: { fontSize: 14, color: theme.ink, textAlign: 'center' },
  header: { paddingHorizontal: space.md, paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.line },
  headerMeta: { fontSize: 13, color: theme.muted },
});
