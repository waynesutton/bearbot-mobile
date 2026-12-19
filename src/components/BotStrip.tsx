// The bot view's row of projects. Each project is a bot with its own threads.
// "All" shows every thread, the same as the classic list.
import { Image, ScrollView, StyleSheet, Text, View } from 'react-native';
import type { ProjectRow } from '../lib/api';
import { haptic } from '../lib/motion';
import { PressableScale } from './PressableScale';
import { theme, space, timeAgo } from '../lib/theme';

// A project id can repeat across runners, so the runner is part of the key.
export function projectKey(p: Pick<ProjectRow, 'runnerId' | 'id'>): string {
  return `${p.runnerId}:${p.id}`;
}

export function BotStrip({
  projects,
  pickedKey,
  onPick,
}: {
  projects: ProjectRow[];
  // null means All.
  pickedKey: string | null;
  onPick: (key: string | null) => void;
}) {
  return (
    <View style={styles.strip}>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} contentContainerStyle={styles.stripContent}>
        <Bot label="All" selected={pickedKey === null} onPress={() => onPick(null)} />
        {projects.map((p) => {
          const key = projectKey(p);
          return <Bot key={key} label={p.title} imageUrl={p.icon?.url} selected={pickedKey === key} onPress={() => onPick(key)} />;
        })}
      </ScrollView>
    </View>
  );
}

// The round avatar: the project's picture when it has one, otherwise its first letter.
function Bot({ label, imageUrl, selected, onPress }: { label: string; imageUrl?: string; selected: boolean; onPress: () => void }) {
  // The All bot shows its word, not a letter.
  const glyph = label === 'All' ? 'All' : (label.trim().charAt(0) || '?').toUpperCase();
  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityState={{ selected }}
      style={styles.bot}
      onPress={() => {
        if (!selected) haptic.select();
        onPress();
      }}
    >
      <View style={[styles.avatar, selected && styles.avatarOn]}>
        {imageUrl ? (
          <Image source={{ uri: imageUrl }} style={styles.avatarImage} />
        ) : (
          <Text style={[styles.avatarText, selected && styles.avatarTextOn]}>{glyph}</Text>
        )}
      </View>
      <Text style={[styles.botName, selected && styles.botNameOn]} numberOfLines={1}>
        {label}
      </Text>
    </PressableScale>
  );
}

// Title and activity for the picked project, above its threads.
export function BotProjectHeader({ project }: { project: ProjectRow }) {
  const last = project.lastActivityAt ?? project.updatedAt;
  const count = project.threadCount;
  return (
    <View style={styles.header}>
      <Text style={styles.headerTitle} numberOfLines={1}>
        {project.title}
      </Text>
      <Text style={styles.headerMeta}>
        {count} {count === 1 ? 'thread' : 'threads'}  ·  Last activity {timeAgo(last)}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  strip: { borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.line, paddingVertical: space.sm },
  stripContent: { paddingHorizontal: space.md, gap: space.md },
  bot: { width: 72, alignItems: 'center', gap: space.xs },
  avatar: {
    width: 52,
    height: 52,
    borderRadius: 26,
    borderWidth: 2,
    borderColor: theme.line,
    backgroundColor: theme.surface,
    alignItems: 'center',
    justifyContent: 'center',
    overflow: 'hidden',
  },
  avatarOn: { borderColor: theme.ink, backgroundColor: theme.inverse },
  avatarImage: { width: 48, height: 48, borderRadius: 24 },
  avatarText: { fontSize: 18, fontWeight: '700', color: theme.ink },
  avatarTextOn: { color: theme.inverseInk },
  botName: { fontSize: 12, color: theme.muted, textAlign: 'center' },
  botNameOn: { color: theme.ink, fontWeight: '600' },
  header: {
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    gap: space.xs,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.line,
  },
  headerTitle: { fontSize: 18, fontWeight: '700', color: theme.ink },
  headerMeta: { fontSize: 13, color: theme.muted },
});
