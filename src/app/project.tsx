// One project's threads, opened from a bot in the bot view. The "No project"
// bot opens the inbox threads that aren't in any project.
import { useState } from 'react';
import { StyleSheet, Switch, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from 'convex/react';
import { phoneProjects, phoneProjectThreads, phoneThreads } from '../lib/api';
import { allThreadsLimit, mergeThreads } from '../lib/project-threads';
import { useStoredKeys } from '../lib/project-stars';
import { usePairedSession } from '../lib/session';
import { NO_PROJECT, inNoProject } from '../components/BotGrid';
import { ThreadList } from '../components/ThreadList';
import { Icon } from '../components/Icon';
import { ProjectMenuButton } from '../components/ProjectMenu';
import { PressableScale } from '../components/PressableScale';
import { edge, theme, radius, space, timeAgo } from '../lib/theme';

export default function ProjectScreen() {
  const session = usePairedSession();
  const params = useLocalSearchParams<{ id: string; runnerId?: string; title?: string }>();
  const id = String(params.id);
  const runnerId = params.runnerId ? String(params.runnerId) : undefined;
  const loose = id === NO_PROJECT || !runnerId;
  const insets = useSafeAreaInsets();

  const inbox = useQuery(phoneThreads, loose ? { token: session.token, view: 'inbox' } : 'skip');
  const projectThreads = useQuery(phoneProjectThreads, loose ? 'skip' : { token: session.token, runnerId, projectId: id });
  // The same list the grid already asked for, so this costs no extra call.
  const projects = useQuery(phoneProjects, loose ? 'skip' : { token: session.token });
  const project = projects?.find((p) => p.runnerId === runnerId && p.id === id);

  // Show all threads, remembered on this phone for each project. The tap
  // counts at once, since the saved choice only changes after it's written.
  const saved = useStoredKeys('showAllThreads');
  const showAllKey = loose ? NO_PROJECT : `${runnerId}:${id}`;
  const [tapped, setTapped] = useState<boolean>();
  const showAll = tapped ?? saved.pins.includes(showAllKey);
  function changeShowAll(on: boolean) {
    setTapped(on);
    saved.toggle(showAllKey, on);
  }

  const whole = useQuery(
    phoneProjectThreads,
    showAll && project && runnerId ? { token: session.token, runnerId, projectId: id, limit: allThreadsLimit(project.threadCount) } : 'skip',
  );
  const sleeping = useQuery(phoneThreads, showAll && loose ? { token: session.token, view: 'hibernating' } : 'skip');
  const archived = useQuery(phoneThreads, showAll && loose ? { token: session.token, view: 'den' } : 'skip');

  // The backend lists a project's archived threads too. They're left out unless you ask for all.
  // While the whole list loads, the newest ones stay up.
  const threads = loose
    ? inbox && (showAll ? mergeThreads(inbox, sleeping, archived) : inbox).filter(inNoProject)
    : showAll ? (whole ?? projectThreads) : projectThreads?.filter((t) => !t.archivedAt);

  const title = project?.title ?? params.title ?? (loose ? 'No project' : 'Project');

  return (
    <View style={styles.wrap}>
      <View style={[styles.header, { paddingTop: insets.top + space.xs }]}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Back" style={styles.action} onPress={() => router.back()}>
          <Icon name="chevron.left" size={20} color={theme.ink} fallback={<Text style={styles.arrow}>‹</Text>} />
        </PressableScale>
        <PressableScale
          style={styles.heading}
          disabled={loose}
          accessibilityRole={loose ? 'header' : 'button'}
          accessibilityLabel={loose ? title : `View and edit ${title}`}
          onPress={() => runnerId && router.push({ pathname: '/project-info', params: { id, runnerId, title } })}
        >
          <Text accessibilityRole="header" numberOfLines={2} style={styles.title}>{title}{loose ? '' : '  ›'}</Text>
          {project && (
            <Text style={styles.meta}>
              {project.threadCount} {project.threadCount === 1 ? 'thread' : 'threads'}  ·  Last activity {timeAgo(project.lastActivityAt ?? project.updatedAt)}
            </Text>
          )}
        </PressableScale>
        <View style={styles.action}>
          {!loose && runnerId && <ProjectMenuButton project={{ id, runnerId, title }} />}
        </View>
      </View>
      <View style={styles.showAll}>
        <View style={styles.showAllText}>
          <Text style={styles.showAllLabel}>Show all threads</Text>
          <Text style={styles.showAllHint}>Running, hibernating and archived</Text>
        </View>
        <Switch
          accessibilityLabel="Show all threads"
          accessibilityHint="Includes running, hibernating and archived threads"
          value={showAll}
          onValueChange={changeShowAll}
          trackColor={{ true: theme.inverse, false: theme.fill }}
        />
      </View>
      <ThreadList
        threads={threads}
        swipeToken={session.token}
        bottomSpace={88}
        empty={loose ? 'Every thread is in a project.' : showAll || !project?.threadCount ? 'No threads in this project yet.' : 'No open threads. Turn on Show all threads to see archived ones.'}
      />
      {/* Starts a thread in this project. From "No project" it opens with no project picked. */}
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel={loose ? 'New thread' : 'New thread in this project'}
        style={[styles.fab, { bottom: Math.max(insets.bottom, space.md) }]}
        onPress={() => router.push(loose || !runnerId ? '/new-thread' : { pathname: '/new-thread', params: { projectId: id, runnerId } })}
      >
        <Text style={styles.fabPlus}>+</Text>
        <Text style={styles.fabText}>New thread</Text>
      </PressableScale>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  header: { flexDirection: 'row', alignItems: 'center', paddingHorizontal: space.sm, paddingBottom: space.sm },
  action: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  arrow: { fontSize: 30, color: theme.ink },
  heading: { flex: 1, minHeight: 44, justifyContent: 'center', gap: 3 },
  title: { textAlign: 'center', fontSize: 17, fontWeight: '600', color: theme.ink },
  meta: { textAlign: 'center', fontSize: 13, color: theme.muted },
  showAll: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: edge.line,
  },
  showAllText: { flex: 1, gap: 2 },
  showAllLabel: { fontSize: 15, fontWeight: '500', color: theme.ink },
  showAllHint: { fontSize: 13, color: theme.muted },
  fab: {
    position: 'absolute',
    right: space.md,
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs,
    height: 48,
    paddingHorizontal: space.md + 2,
    borderRadius: radius.pill,
    backgroundColor: theme.inverse,
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 12,
    shadowOffset: { width: 0, height: 6 },
  },
  fabPlus: { color: theme.inverseInk, fontSize: 20, lineHeight: 22, fontWeight: '500' },
  fabText: { color: theme.inverseInk, fontSize: 15, fontWeight: '600' },
});
