import { useQueueStar } from '../components/PendingStars';
import { ThreadMentions } from '../components/ThreadMentions';
// Start a new thread on a cloud machine (Fly, InstaBox, etc.) right from the phone.
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PressableScale } from '../components/PressableScale';
import { router, useLocalSearchParams } from 'expo-router';
import { useAction } from 'convex/react';
import { phoneStartCloudThread } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { useCloudChoices } from '../lib/use-cloud';
import { haptic } from '../lib/motion';
import { edge, theme, useEdge, radius, space } from '../lib/theme';
import { useAccent } from '../lib/use-accent';

export default function CloudNewScreen() {
  const accent = useAccent();
  const { ink } = useEdge();
  const [caret, setCaret] = useState<number>();
  const queueStar = useQueueStar();
  const session = usePairedSession();
  const params = useLocalSearchParams<{ star?: string; serviceId?: string }>();
  const cloud = useCloudChoices(session.token);
  const startCloudThread = useAction(phoneStartCloudThread);

  const [pickedServiceId, setPickedServiceId] = useState<string | null>(params.serviceId ? String(params.serviceId) : null);
  const [pickedRepoId, setPickedRepoId] = useState<string | null>(null);
  const [pickedLogin, setPickedLogin] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [starting, setStarting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  if (cloud === undefined) {
    return <Text style={styles.empty}>Loading cloud options</Text>;
  }
  if (cloud === null) {
    return <Text style={styles.empty}>Cloud threads aren’t available on your Threadbear backend.</Text>;
  }

  const serviceId = pickedServiceId ?? cloud.services[0]?.serviceId ?? null;
  const repoId = pickedRepoId ?? cloud.repos[0]?.repoId ?? null;
  const login = pickedLogin ?? cloud.logins[0] ?? undefined;

  const canStart = Boolean(serviceId && repoId && text.trim() && !starting);

  async function onStart() {
    if (!serviceId || !repoId || !text.trim() || starting) return;
    setStarting(true);
    setError(null);
    try {
      const result = await startCloudThread({
        token: session.token,
        serviceId,
        repoId,
        ...(login ? { login } : {}),
        text: text.trim(),
      });
      // Replace this screen with the new thread so Back returns to Runners.
      if (params.star === '1') queueStar({ threadId: result.threadId });
      haptic.success();
      router.replace(`/thread/${encodeURIComponent(result.threadId)}`);
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not start the cloud thread. Try again.');
    } finally {
      setStarting(false);
    }
  }

  if (cloud.services.length === 0) {
    return <Text style={styles.empty}>No cloud machines set up yet. Add one on your Mac first.</Text>;
  }

  if (cloud.repos.length === 0) {
    return <Text style={styles.empty}>No cloud repos synced yet. Open a git repo on your Mac so it appears here.</Text>;
  }

  return (
    <View style={styles.wrap}>
      {/* iOS insets the scroll view by the keyboard's real overlap and keeps the focused field in view. */}
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive">
        <Text style={styles.label}>Cloud machine</Text>
        <View style={styles.chips}>
          {cloud.services.map((s) => {
            const on = s.serviceId === serviceId;
            return (
              <PressableScale key={s.serviceId} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.chip, on && styles.on, on && { backgroundColor: accent.fill }]} onPress={() => setPickedServiceId(s.serviceId)}>
                <Text style={[styles.chipText, on && { color: accent.ink }]}>{s.name}</Text>
              </PressableScale>
            );
          })}
        </View>

        <Text style={styles.label}>Repo</Text>
        <View style={styles.list}>
          {cloud.repos.map((r) => {
            const on = r.repoId === repoId;
            return (
              <PressableScale key={r.repoId} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.row, on && { borderColor: ink }]} onPress={() => setPickedRepoId(r.repoId)}>
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {r.label}
                  </Text>
                  <Text style={styles.rowMeta} numberOfLines={1}>
                    {r.baseBranch}
                    {r.subfolder ? `  ·  ${r.subfolder}` : ''}
                  </Text>
                </View>
                <View style={[styles.radio, on && styles.on, on && { backgroundColor: accent.fill }]} />
              </PressableScale>
            );
          })}
        </View>

        {cloud.logins.length > 1 ? (
          <>
            <Text style={styles.label}>Login</Text>
            <View style={styles.chips}>
              {cloud.logins.map((l) => {
                const on = l === login;
                return (
                  <PressableScale key={l} accessibilityRole="radio" accessibilityState={{ checked: on }} style={[styles.chip, on && styles.on, on && { backgroundColor: accent.fill }]} onPress={() => setPickedLogin(l)}>
                    <Text style={[styles.chipText, on && { color: accent.ink }]}>{l}</Text>
                  </PressableScale>
                );
              })}
            </View>
          </>
        ) : null}

        <Text style={styles.label}>What should it do?</Text>
        <ThreadMentions caret={caret} token={session.token} value={text} onChange={setText} />
        <TextInput
            onSelectionChange={event => setCaret(event.nativeEvent.selection.end)}
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="Describe the task for this cloud thread"
          placeholderTextColor={theme.muted}
          multiline
          editable={!starting}
        />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        <PressableScale accessibilityRole="button" style={[styles.start, { backgroundColor: accent.fill }, !canStart && styles.disabled]} onPress={onStart} disabled={!canStart}>
          {starting ? <ActivityIndicator color={accent.ink} /> : <Text style={[styles.startText, { color: accent.ink }]}>Start cloud thread</Text>}
        </PressableScale>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  content: { padding: space.md, gap: space.sm },
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15 },
  label: { fontSize: 13, fontWeight: '600', color: theme.muted, marginTop: space.sm },
  chips: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs },
  chip: { borderWidth: 1, borderColor: edge.line, borderRadius: radius.sm, paddingHorizontal: space.md, paddingVertical: 8 },
  on: { borderColor: 'transparent' },
  chipText: { fontSize: 14, fontWeight: '600', color: theme.ink },
  list: { gap: space.xs },
  row: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderWidth: 1,
    borderColor: edge.line,
    borderRadius: radius.md,
    padding: space.md,
  },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: '600', color: theme.ink },
  rowMeta: { fontSize: 13, color: theme.muted },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: edge.ring, backgroundColor: theme.bg },
  input: {
    minHeight: 100,
    borderWidth: 1,
    borderColor: edge.line,
    borderRadius: radius.md,
    padding: space.md,
    fontSize: 16,
    color: theme.ink,
    textAlignVertical: 'top',
  },
  error: { color: theme.danger, fontSize: 14 },
  start: { marginTop: space.sm, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center' },
  startText: { fontSize: 16, fontWeight: '600' },
  disabled: { opacity: 0.4 },
});
