// Start a new thread: pick a Mac (or go to a cloud machine), say what to do, and
// open the thread once that Mac has made it.
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PressableScale } from '../components/PressableScale';
import { router } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { phoneCloudChoices, phoneCommand, phoneCreate, phoneRunners } from '../lib/api';
import { defaultRunner, isOnline } from '../lib/runners';
import { photosAvailable } from '../lib/picker';
import { usePairedSession } from '../lib/session';
import { usePhotos } from '../lib/use-photos';
import { withPictureMarkers } from '../lib/uploads';
import { haptic } from '../lib/motion';
import { AddPhotosButton } from '../components/AddPhotosButton';
import { PhotoTray } from '../components/PhotoTray';
import { theme, radius, space } from '../lib/theme';

export default function NewThreadScreen() {
  const session = usePairedSession();
  const runners = useQuery(phoneRunners, { token: session.token });
  const cloud = useQuery(phoneCloudChoices, { token: session.token });
  const create = useMutation(phoneCreate);
  const [error, setError] = useState<string | null>(null);
  const photos = usePhotos(session.token, setError);

  const [now] = useState(() => Date.now());
  const [pickedId, setPickedId] = useState<string | null>(null);
  const [text, setText] = useState('');
  const [starting, setStarting] = useState(false);
  const [commandId, setCommandId] = useState<string | null>(null);

  const command = useQuery(phoneCommand, commandId ? { token: session.token, commandId } : 'skip');

  // Replace this screen with the thread, so Back goes to the inbox.
  // The haptic lands with the screen change, not when the request was queued.
  useEffect(() => {
    if (!command?.threadId) return;
    haptic.success();
    router.replace(`/thread/${encodeURIComponent(command.threadId)}`);
  }, [command?.threadId]);

  useEffect(() => {
    if (command?.state === 'failed') haptic.error();
  }, [command?.state]);

  if (runners === undefined) {
    return <Text style={styles.empty}>Loading your Macs</Text>;
  }

  const macs = runners.filter((r) => !r.draining);
  const runner = macs.find((r) => r.runnerId === pickedId) ?? defaultRunner(macs, now);
  const hasCloud = Boolean(cloud?.services.length);

  // Sent: wait for the Mac to make the thread.
  if (commandId) {
    const failed = command?.state === 'failed';
    const asleep = runner && !isOnline(runner, now);
    return (
      <View style={styles.waiting}>
        {failed ? null : <ActivityIndicator color={theme.ink} />}
        <Text style={styles.waitTitle}>{failed ? 'The thread could not start' : `Starting on ${runner?.name ?? 'your Mac'}`}</Text>
        <Text style={styles.waitText}>
          {failed
            ? (command?.note ?? 'Try again from the inbox.')
            : asleep
              ? 'That Mac is offline. The thread starts when it wakes up, and shows in your inbox.'
              : 'It opens here as soon as the Mac picks it up.'}
        </Text>
        <PressableScale accessibilityRole="button" style={styles.secondary} onPress={() => router.back()}>
          <Text style={styles.secondaryText}>Back to inbox</Text>
        </PressableScale>
      </View>
    );
  }

  const hasContent = Boolean(text.trim() || photos.storageIds.length);
  const canStart = Boolean(runner && hasContent && !starting && !photos.uploading && !photos.failed);

  async function onStart() {
    if (!runner || !canStart) return;
    const images = photos.storageIds;
    setStarting(true);
    setError(null);
    try {
      setCommandId(
        await create({
          token: session.token,
          text: withPictureMarkers(text, images.length),
          runnerId: runner.runnerId,
          ...(images.length ? { images } : {}),
        }),
      );
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not start the thread. Try again.');
    } finally {
      setStarting(false);
    }
  }

  return (
    <View style={styles.wrap}>
      {/* iOS insets the scroll view by the keyboard's real overlap and keeps the focused field in view. */}
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive">
        <Text style={styles.label}>Runner</Text>
        {macs.length === 0 ? <Text style={styles.note}>No Macs paired yet. Open Threadbear on a Mac first.</Text> : null}
        <View style={styles.list}>
          {macs.map((r) => {
            const on = r.runnerId === runner?.runnerId;
            const online = isOnline(r, now);
            return (
              <PressableScale
                key={r.runnerId}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                style={[styles.row, on && styles.rowOn]}
                onPress={() => {
                  if (!on) haptic.select();
                  setPickedId(r.runnerId);
                }}
              >
                <View style={[styles.dot, online && styles.dotOn]} />
                <View style={styles.rowText}>
                  <Text style={styles.rowTitle} numberOfLines={1}>
                    {r.name}
                  </Text>
                  <Text style={styles.rowMeta}>
                    {online ? 'Online' : 'Offline, starts when it wakes'}
                    {r.main ? '  ·  Main Mac' : ''}
                  </Text>
                </View>
                <View style={[styles.radio, on && styles.radioOn]} />
              </PressableScale>
            );
          })}
          {hasCloud ? (
            <PressableScale accessibilityRole="link" style={styles.row} onPress={() => router.replace('/cloud-new')}>
              <View style={[styles.dot, styles.dotOn]} />
              <View style={styles.rowText}>
                <Text style={styles.rowTitle}>Cloud machine</Text>
                <Text style={styles.rowMeta}>Runs in the cloud, even with your Macs asleep</Text>
              </View>
              <Text style={styles.chevron}>›</Text>
            </PressableScale>
          ) : null}
        </View>

        <Text style={styles.label}>What should it do?</Text>
        <TextInput
          style={styles.input}
          value={text}
          onChangeText={setText}
          placeholder="Describe the task for the new thread"
          placeholderTextColor={theme.muted}
          multiline
          autoFocus
          editable={!starting}
        />

        {photosAvailable ? (
          <View style={styles.photoRow}>
            <AddPhotosButton onPress={photos.choose} disabled={starting || photos.full} />
            {photos.photos.length ? (
              <View style={styles.tray}>
                <PhotoTray photos={photos.photos} onRemove={photos.remove} />
              </View>
            ) : (
              <Text style={styles.note}>Add photos (optional)</Text>
            )}
          </View>
        ) : null}

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {photos.failed ? <Text style={styles.error}>Remove the photo that failed to start this thread.</Text> : null}

        <PressableScale accessibilityRole="button" style={[styles.start, !canStart && styles.disabled]} onPress={onStart} disabled={!canStart}>
          {starting ? <ActivityIndicator color={theme.inverseInk} /> : <Text style={styles.startText}>Start thread</Text>}
        </PressableScale>
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  content: { padding: space.md, gap: space.sm },
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15 },
  note: { color: theme.muted, fontSize: 14 },
  label: { fontSize: 13, fontWeight: '600', color: theme.muted, marginTop: space.sm },
  list: { gap: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm, borderWidth: 1, borderColor: theme.line, borderRadius: radius.md, padding: space.md },
  rowOn: { borderColor: theme.ink },
  rowText: { flex: 1, gap: 2 },
  rowTitle: { fontSize: 15, fontWeight: '600', color: theme.ink },
  rowMeta: { fontSize: 13, color: theme.muted },
  dot: { width: 8, height: 8, borderRadius: 4, backgroundColor: theme.line },
  dotOn: { backgroundColor: theme.ink },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: theme.ink, backgroundColor: theme.bg },
  radioOn: { backgroundColor: theme.ink },
  chevron: { fontSize: 22, color: theme.muted },
  input: {
    minHeight: 120,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: radius.md,
    padding: space.md,
    fontSize: 16,
    color: theme.ink,
    textAlignVertical: 'top',
  },
  error: { color: theme.danger, fontSize: 14 },
  photoRow: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  tray: { flex: 1, marginTop: -space.sm },
  start: { marginTop: space.sm, backgroundColor: theme.inverse, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center' },
  startText: { color: theme.inverseInk, fontSize: 16, fontWeight: '600' },
  disabled: { opacity: 0.4 },
  waiting: { flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center', padding: space.lg, gap: space.sm },
  waitTitle: { fontSize: 18, fontWeight: '600', color: theme.ink, textAlign: 'center' },
  waitText: { fontSize: 15, color: theme.muted, textAlign: 'center' },
  secondary: { marginTop: space.md, borderWidth: 1, borderColor: theme.ink, borderRadius: radius.md, paddingVertical: 12, paddingHorizontal: space.lg },
  secondaryText: { color: theme.ink, fontSize: 15, fontWeight: '600' },
});
