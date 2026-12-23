// Settings, Project colors: every project with the color it shows in. Tap one to change
// it, or clear them all so every project follows the app color again.
import { Alert, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from 'convex/react';
import { PressableScale } from '../components/PressableScale';
import { phoneProjects } from '../lib/api';
import { colorName, projectKey } from '../lib/accent';
import { haptic } from '../lib/motion';
import { usePairedSession } from '../lib/session';
import { radius, space, theme } from '../lib/theme';
import { accentFor } from '../lib/use-accent';
import { useUiStyle } from '../lib/ui-style';

export default function ProjectColorsScreen() {
  const session = usePairedSession();
  const projects = useQuery(phoneProjects, { token: session.token });
  const { colors, resetProjectColors } = useUiStyle();

  function confirmReset() {
    Alert.alert('Reset all project colors?', 'Every project goes back to the app color. The app color stays as it is.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Reset',
        style: 'destructive',
        onPress: () => {
          resetProjectColors();
          haptic.success();
        },
      },
    ]);
  }

  const open = projects?.filter((p) => !p.archived);
  return (
    <ScrollView style={styles.wrap} contentContainerStyle={styles.content}>
      <Text style={styles.note}>A project’s own color is used in its threads instead of the app color.</Text>
      {open === undefined ? <Text style={styles.note}>Loading projects</Text> : null}
      {open && !open.length ? <Text style={styles.note}>No projects yet.</Text> : null}
      {open?.map((p) => {
        const own = colors.projects[projectKey(p.runnerId, p.id)];
        return (
          <PressableScale
            key={projectKey(p.runnerId, p.id)}
            accessibilityRole="button"
            style={styles.row}
            onPress={() => router.push({ pathname: '/color', params: { id: p.id, runnerId: p.runnerId, title: p.title } })}
          >
            <View style={[styles.dot, { backgroundColor: accentFor(own ?? colors.app).fill }]} />
            <Text style={styles.name} numberOfLines={1}>{p.title}</Text>
            <Text style={styles.value}>{own ? colorName(own) : 'App color'}</Text>
            <Text style={styles.chevron}>›</Text>
          </PressableScale>
        );
      })}
      {Object.keys(colors.projects).length ? (
        <PressableScale accessibilityRole="button" style={styles.reset} onPress={confirmReset}>
          <Text style={styles.resetText}>Reset all project colors</Text>
        </PressableScale>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  content: { padding: space.md, paddingBottom: space.lg * 2 },
  note: { fontSize: 14, lineHeight: 20, color: theme.muted, marginBottom: space.sm },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 2, minHeight: 54 },
  dot: { width: 28, height: 28, borderRadius: 14 },
  name: { flex: 1, fontSize: 16, fontWeight: '500', color: theme.ink },
  value: { fontSize: 14, color: theme.muted },
  chevron: { fontSize: 22, color: theme.muted },
  reset: { marginTop: space.lg, minHeight: 50, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.fill },
  resetText: { fontSize: 16, fontWeight: '600', color: theme.danger },
});
