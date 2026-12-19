// One project's threads, opened from a bot in the bot view. The "No project"
// bot opens the inbox threads that aren't in any project.
import { StyleSheet, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useQuery } from 'convex/react';
import { phoneProjects, phoneProjectThreads, phoneThreads } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { BotProjectHeader, NO_PROJECT, inNoProject } from '../components/BotGrid';
import { ThreadList } from '../components/ThreadList';
import { ProjectMenuButton } from '../components/ProjectMenu';
import { theme } from '../lib/theme';

export default function ProjectScreen() {
  const session = usePairedSession();
  const params = useLocalSearchParams<{ id: string; runnerId?: string; title?: string }>();
  const id = String(params.id);
  const runnerId = params.runnerId ? String(params.runnerId) : undefined;
  const loose = id === NO_PROJECT || !runnerId;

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
        header={project ? <BotProjectHeader project={project} /> : undefined}
        empty={loose ? 'Every thread is in a project.' : 'No threads in this project yet.'}
      />
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
});
