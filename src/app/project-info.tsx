// A project's details: its goals, where it stands, its notes and folders.
// Read only: phones can't change a project yet.
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useQuery } from 'convex/react';
import { phoneProject } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { Markdown } from '../components/Markdown';
import { shortFolder } from '../lib/thread-menu';
import { theme, radius, space } from '../lib/theme';

export default function ProjectInfoScreen() {
  const session = usePairedSession();
  const params = useLocalSearchParams<{ id: string; runnerId: string; title?: string }>();
  const project = useQuery(phoneProject, { token: session.token, runnerId: String(params.runnerId), id: String(params.id) });

  const sections = project
    ? [
        { label: 'Goals', text: project.goals },
        { label: 'State', text: project.state },
        { label: 'Notes', text: project.notes },
      ].filter((s) => s.text?.trim())
    : [];

  return (
    <ScrollView style={styles.wrap} contentContainerStyle={styles.content}>
      <Stack.Screen options={{ title: 'Project details' }} />
      <Text style={styles.title}>{project?.title ?? params.title ?? 'Project'}</Text>
      {project === undefined ? <Text style={styles.muted}>Loading</Text> : null}
      {project === null ? <Text style={styles.muted}>This project is no longer on your Mac.</Text> : null}
      {sections.map((s) => (
        <View key={s.label} style={styles.group}>
          <Text style={styles.label}>{s.label}</Text>
          <View style={styles.card}>
            <Markdown text={s.text ?? ''} />
          </View>
        </View>
      ))}
      {project?.folders?.length ? (
        <View style={styles.group}>
          <Text style={styles.label}>Folders</Text>
          <View style={styles.card}>
            {project.folders.map((f) => (
              <Text key={f} style={styles.folder}>
                {shortFolder(f)}
              </Text>
            ))}
          </View>
        </View>
      ) : null}
      {project && !sections.length ? <Text style={styles.muted}>No goals, state or notes yet.</Text> : null}
      {project ? <Text style={styles.muted}>To rename or change this project, use Threadbear on your Mac.</Text> : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  content: { padding: space.md, gap: space.md, paddingBottom: space.lg * 2 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '600', color: theme.ink, letterSpacing: -0.3 },
  group: { gap: space.xs + 2 },
  label: { fontSize: 13, fontWeight: '600', color: theme.muted, marginLeft: space.xs },
  card: { backgroundColor: theme.surface, borderRadius: radius.lg, padding: space.md, gap: space.xs },
  folder: { fontSize: 15, color: theme.ink },
  muted: { fontSize: 14, lineHeight: 20, color: theme.muted },
});
