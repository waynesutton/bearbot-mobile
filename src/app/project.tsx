// One project's threads, opened from a bot in the bot view. The "No project"
// bot opens the inbox threads that aren't in any project.
import { StyleSheet, Text, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { useQuery } from 'convex/react';
import { phoneProjects, phoneProjectThreads, phoneThreads } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { BotProjectHeader, NO_PROJECT, inNoProject } from '../components/BotGrid';
import { ThreadList } from '../components/ThreadList';
import { ProjectMenuButton } from '../components/ProjectMenu';
import { PressableScale } from '../components/PressableScale';
import { theme, radius, space } from '../lib/theme';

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

  // The backend lists a project's archived threads too. Leave them out, so an archived row goes away.
  const threads = loose ? inbox?.filter(inNoProject) : projectThreads?.filter((t) => !t.archivedAt);

  return (
    <View style={styles.wrap}>
      <Stack.Screen
        options={{
          title: params.title ? String(params.title) : loose ? 'No project' : 'Project',
          headerRight: loose || !runnerId ? undefined : () => <ProjectMenuButton project={{ id, runnerId, title: project?.title ?? String(params.title ?? 'Project') }} />,
        }}
      />
      <ThreadList
        threads={threads}
        swipeToken={session.token}
        bottomSpace={88}
        header={project ? <BotProjectHeader project={project} /> : undefined}
        empty={loose ? 'Every thread is in a project.' : 'No threads in this project yet.'}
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
