// Start a new thread: pick a Mac (or go to a cloud machine), say what to do, and
// open the thread once that Mac has made it.
import { useEffect, useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { PressableScale } from '../components/PressableScale';
import { router } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { phoneCloudChoices, phoneCommand, phoneCreate, phoneRunners } from '../lib/api';
import { defaultRunner, isOnline } from '../lib/runners';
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

  const runnerOnline = runner ? isOnline(runner, now) : false;

  return (
    <View style={styles.wrap}>
      {/* iOS insets the scroll view by the keyboard's real overlap and keeps the focused field in view. */}
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive">
        {/* Small tabs, one per Mac, in a row that scrolls sideways when there are many. */}
        <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.tabs} contentContainerStyle={styles.tabsContent}>
          {macs.map((r) => {
            const on = r.runnerId === runner?.runnerId;
            const online = isOnline(r, now);
            return (
              <PressableScale
                key={r.runnerId}
                accessibilityRole="radio"
                accessibilityState={{ checked: on }}
                accessibilityLabel={`${r.name}, ${online ? 'online' : 'offline'}`}
                style={[styles.tab, on && styles.tabOn]}
                onPress={() => {
                  if (!on) haptic.select();
                  setPickedId(r.runnerId);
                }}
              >
                <View style={[styles.dot, online ? (on ? styles.dotOnPicked : styles.dotOn) : on ? styles.dotOffPicked : styles.dotOff]} />
                <Text style={[styles.tabText, on && styles.tabTextOn]} numberOfLines={1}>
                  {r.name}
                </Text>
              </PressableScale>
            );
          })}
          {hasCloud ? (
            <PressableScale accessibilityRole="link" style={styles.tab} onPress={() => router.replace('/cloud-new')}>
              <Text style={styles.tabText}>Cloud</Text>
              <Text style={styles.tabChevron}>›</Text>
            </PressableScale>
          ) : null}
        </ScrollView>
        <Text style={styles.note}>
          {runner
            ? `${runnerOnline ? 'Online' : 'Offline, starts when it wakes'}${runner.main ? '  ·  Main Mac' : ''}`
            : 'No Macs paired yet. Open Threadbear on a Mac first.'}
        </Text>

        {/* One card holds the task, its photos, and the buttons. */}
        <View style={styles.card}>
          <TextInput
            style={styles.input}
            value={text}
            onChangeText={setText}
            placeholder="What should it do?"
            placeholderTextColor={theme.muted}
            multiline
            autoFocus
            editable={!starting}
          />
          {photos.photos.length ? (
            <View style={styles.tray}>
              <PhotoTray photos={photos.photos} onRemove={photos.remove} />
            </View>
          ) : null}
          <View style={styles.cardFooter}>
            <AddPhotosButton onPress={photos.choose} disabled={starting || photos.full} />
            <PressableScale accessibilityRole="button" style={[styles.start, !canStart && styles.disabled]} onPress={onStart} disabled={!canStart}>
              {starting ? <ActivityIndicator color={theme.inverseInk} /> : <Text style={styles.startText}>Start thread</Text>}
            </PressableScale>
          </View>
        </View>

        {error ? <Text style={styles.error}>{error}</Text> : null}
        {photos.failed ? <Text style={styles.error}>Remove the photo that failed to start this thread.</Text> : null}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  content: { padding: space.md, gap: space.sm },
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15 },
  note: { color: theme.muted, fontSize: 13, marginLeft: space.xs },
  // The row bleeds to the screen edges so tabs scroll under them, not into a margin.
  tabs: { flexGrow: 0, marginHorizontal: -space.md },
  tabsContent: { paddingHorizontal: space.md, gap: space.xs + 2 },
  tab: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.xs + 1,
    maxWidth: 220,
    backgroundColor: theme.surface,
    borderRadius: radius.pill,
    paddingHorizontal: space.sm + 4,
    paddingVertical: 9,
  },
  tabOn: { backgroundColor: theme.inverse },
  tabText: { flexShrink: 1, fontSize: 14, fontWeight: '600', color: theme.ink },
  tabTextOn: { color: theme.inverseInk },
  tabChevron: { fontSize: 16, lineHeight: 18, color: theme.muted },
  // Online is a solid dot, offline a hollow ring, in the tab's own text color.
  dot: { width: 7, height: 7, borderRadius: 3.5 },
  dotOn: { backgroundColor: theme.ink },
  dotOnPicked: { backgroundColor: theme.inverseInk },
  dotOff: { borderWidth: 1.5, borderColor: theme.muted },
  dotOffPicked: { borderWidth: 1.5, borderColor: theme.inverseInk },
  card: { marginTop: space.xs, backgroundColor: theme.surface, borderRadius: radius.lg + 4, padding: 6 },
  input: {
    minHeight: 120,
    maxHeight: 260,
    paddingHorizontal: space.sm + 2,
    paddingTop: space.sm + 2,
    paddingBottom: space.sm,
    fontSize: 17,
    lineHeight: 23,
    color: theme.ink,
    textAlignVertical: 'top',
  },
  tray: { marginBottom: space.xs },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between' },
  error: { color: theme.danger, fontSize: 14, marginLeft: space.xs },
  // Stays on the right on builds with no photo button.
  start: { marginLeft: 'auto', minWidth: 124, height: 40, backgroundColor: theme.inverse, borderRadius: radius.pill, paddingHorizontal: space.md, alignItems: 'center', justifyContent: 'center' },
  startText: { color: theme.inverseInk, fontSize: 15, fontWeight: '600' },
  disabled: { opacity: 0.4 },
  waiting: { flex: 1, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center', padding: space.lg, gap: space.sm },
  waitTitle: { fontSize: 18, fontWeight: '600', color: theme.ink, textAlign: 'center' },
  waitText: { fontSize: 15, color: theme.muted, textAlign: 'center' },
  secondary: { marginTop: space.md, borderWidth: 1, borderColor: theme.ink, borderRadius: radius.pill, paddingVertical: 12, paddingHorizontal: space.lg },
  secondaryText: { color: theme.ink, fontSize: 15, fontWeight: '600' },
});
