// A thread's highlights, like the panel beside a thread on the Mac: what you
// asked, the agent's task list, what it suggests next, what's still open, its
// links and its projects. Built from what the thread's row already carries.
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router, useLocalSearchParams } from 'expo-router';
import { useQuery } from 'convex/react';
import { phoneThread } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { PressableScale } from '../components/PressableScale';
import { costLabel, shortFolder } from '../lib/thread-menu';
import { modelTitle } from '../lib/models';
import { theme, radius, space } from '../lib/theme';

export default function HighlightsScreen() {
  const session = usePairedSession();
  const params = useLocalSearchParams<{ threadId: string }>();
  const data = useQuery(phoneThread, { token: session.token, threadId: String(params.threadId) });

  if (data === undefined) return <Text style={styles.muted}>Loading</Text>;
  const t = data.thread;
  const tasks = t.completion?.tasks ?? [];
  // What's still pending or blocked comes first, as on the Mac.
  const open = tasks.filter((x) => x.status !== 'completed');
  const done = tasks.length - open.length;
  const model = t.modelInUse ?? t.model;
  const facts = [shortFolder(t.cwd), [t.accountId, model ? modelTitle(model) : undefined].filter(Boolean).join(' · ') || undefined, costLabel(t.costUsd)].filter(Boolean) as string[];
  const empty = !t.asked && !t.recap && !tasks.length && !t.next?.length && !t.looseEnds?.length && !t.links?.length && !t.projects?.length;

  return (
    <ScrollView style={styles.wrap} contentContainerStyle={styles.content}>
      <Text style={styles.title}>{t.title}</Text>

      {t.asked ? (
        <Section label="You asked">
          <Text style={styles.text}>{t.asked}</Text>
        </Section>
      ) : null}

      {t.recap ? (
        <Section label="Where it stands">
          <Text style={styles.text}>{t.recap}</Text>
        </Section>
      ) : null}

      {tasks.length ? (
        <Section label={`Task list  ·  ${done} of ${tasks.length} completed`}>
          {open.map((x) => (
            <View key={x.id} style={styles.line}>
              <View style={[styles.box, x.status === 'blocked' && styles.boxBlocked]} />
              <Text style={styles.text}>
                {x.title}
                {x.status === 'blocked' ? '  (blocked)' : ''}
              </Text>
            </View>
          ))}
          {done ? <Text style={styles.note}>{open.length ? `${done} completed` : 'All completed'}</Text> : null}
        </Section>
      ) : null}

      {t.next?.length ? (
        <Section label="Suggested next">
          {t.next.map((n) => (
            <View key={n} style={styles.line}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.text}>{n}</Text>
            </View>
          ))}
        </Section>
      ) : null}

      {t.looseEnds?.length ? (
        <Section label="Still open">
          {t.looseEnds.map((l, i) => (
            <View key={`${l.kind}-${i}`} style={styles.line}>
              <Text style={styles.bullet}>•</Text>
              <Text style={styles.text}>{l.text}</Text>
            </View>
          ))}
        </Section>
      ) : null}

      {t.links?.length ? (
        <Section label="Links">
          {t.links.map((l) => (
            <PressableScale key={l.url} accessibilityRole="link" style={styles.row} onPress={() => Linking.openURL(l.url).catch(() => {})}>
              <Text style={styles.rowText}>{l.title}</Text>
              <Text style={styles.rowArrow}>↗</Text>
            </PressableScale>
          ))}
        </Section>
      ) : null}

      {t.projects?.length ? (
        <Section label={t.projects.length === 1 ? 'Project' : 'Projects'}>
          {t.projects.map((p) => (
            <PressableScale
              key={p.id}
              accessibilityRole="button"
              style={styles.row}
              onPress={() => router.push({ pathname: '/project-info', params: { id: p.id, runnerId: t.runnerId, title: p.title } })}
            >
              <Text style={styles.rowText}>{p.title}</Text>
              <Text style={styles.rowArrow}>›</Text>
            </PressableScale>
          ))}
        </Section>
      ) : null}

      {facts.length ? (
        <Section label="Details">
          {facts.map((f) => (
            <Text key={f} style={styles.note}>
              {f}
            </Text>
          ))}
        </Section>
      ) : null}

      {empty ? <Text style={styles.muted}>Nothing to show yet. Highlights fill in as the agent works.</Text> : null}
      <Text style={styles.muted}>Pinned items and the files a thread wrote show on your Mac only.</Text>
    </ScrollView>
  );
}

function Section({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <View style={styles.card}>{children}</View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  content: { padding: space.md, gap: space.md, paddingBottom: space.lg * 2 },
  title: { fontSize: 22, lineHeight: 28, fontWeight: '600', color: theme.ink, letterSpacing: -0.3 },
  group: { gap: space.xs },
  label: { fontSize: 13, fontWeight: '600', color: theme.muted, marginLeft: space.xs },
  card: { backgroundColor: theme.surface, borderRadius: radius.md, padding: space.md, gap: space.sm },
  text: { flex: 1, fontSize: 15, lineHeight: 21, color: theme.ink },
  note: { fontSize: 13, lineHeight: 18, color: theme.muted },
  line: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm },
  bullet: { fontSize: 15, lineHeight: 21, color: theme.muted },
  box: { width: 14, height: 14, marginTop: 3, borderRadius: 4, borderWidth: 1.5, borderColor: theme.ink },
  boxBlocked: { borderColor: theme.danger },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm },
  rowText: { flexShrink: 1, fontSize: 15, fontWeight: '500', color: theme.ink },
  rowArrow: { fontSize: 16, color: theme.muted },
  muted: { color: theme.muted, fontSize: 13, lineHeight: 18, paddingHorizontal: space.xs },
});
