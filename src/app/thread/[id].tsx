// One thread: the newest messages, a composer with photos, and Stop while the agent runs.
import { useEffect, useRef, useState } from 'react';
import { FlatList, StyleSheet, Text, TextInput, View } from 'react-native';
import { PressableScale } from '../../components/PressableScale';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import { phoneInterrupt, phoneMarkSeen, phoneSend, phoneThread, type ThreadMessage } from '../../lib/api';
import { usePairedSession } from '../../lib/session';
import { usePhotos } from '../../lib/use-photos';
import { withPictureMarkers } from '../../lib/uploads';
import { haptic } from '../../lib/motion';
import { PhotoTray } from '../../components/PhotoTray';
import { AddPhotosButton } from '../../components/AddPhotosButton';
import { KeyboardView } from '../../components/KeyboardView';
import { WorkingPill } from '../../components/WorkingPill';
import { AskCard } from '../../components/AskCard';
import { Markdown } from '../../components/Markdown';
import type { AskAnswer } from '../../lib/asks';
import { Icon } from '../../components/Icon';
import { theme, radius, space } from '../../lib/theme';

export default function ThreadScreen() {
  const session = usePairedSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const threadId = String(id);

  const data = useQuery(phoneThread, { token: session.token, threadId });
  const markSeen = useMutation(phoneMarkSeen);
  const send = useMutation(phoneSend);
  const interrupt = useMutation(phoneInterrupt);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const photos = usePhotos(session.token, setError);
  const seenFor = useRef<string | null>(null);
  // The card of questions answered from this screen (its asksSeq, or -1 for one without).
  const [answeredCard, setAnsweredCard] = useState<number | null>(null);

  // Mark the thread read once per visit, when it has unread activity.
  useEffect(() => {
    if (!data?.thread.unread || seenFor.current === threadId) return;
    seenFor.current = threadId;
    markSeen({ token: session.token, threadId, change: { markSeen: true } }).catch(() => {
      // Not critical: the thread stays unread until the next visit.
    });
  }, [data?.thread.unread, markSeen, session.token, threadId]);

  const canSend = !sending && !photos.uploading && !photos.failed && Boolean(draft.trim() || photos.storageIds.length);

  async function onSend() {
    if (!canSend) return;
    const images = photos.storageIds;
    const text = withPictureMarkers(draft, images.length);
    setSending(true);
    setError(null);
    try {
      await send({ token: session.token, threadId, text, ...(images.length ? { images } : {}) });
      setDraft('');
      photos.clear();
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not send. Try again.');
    } finally {
      setSending(false);
    }
  }

  async function onStop() {
    setError(null);
    haptic.stop();
    try {
      await interrupt({ token: session.token, threadId });
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not stop the thread.');
    }
  }

  // Answers picked on the agent's card, sent as one message with anything typed.
  async function onAnswer(text: string, answers: AskAnswer[], card: number | undefined) {
    if (sending) return;
    setSending(true);
    setError(null);
    try {
      await send({ token: session.token, threadId, text, answers });
      haptic.success();
      setDraft('');
      // Hide this card now: the Mac takes a moment to take it down.
      setAnsweredCard(card ?? -1);
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not send. Try again.');
    } finally {
      setSending(false);
    }
  }

  const running = data?.thread.status === 'running';
  const asks = data?.thread.asks;
  const card = data?.thread.asksSeq;
  // The card shows while the agent waits, until it's answered from here.
  const showAsks = Boolean(asks?.some((a) => !a.ticked) && !running && answeredCard !== (card ?? -1));
  // The newest message first, for an inverted list that opens at the bottom.
  const newestFirst: ThreadMessage[] = data ? [...data.messages].sort((a, b) => b.seq - a.seq) : [];

  return (
    <KeyboardView style={styles.wrap}>
      <Stack.Screen options={{ title: data?.thread.title || 'Thread' }} />

      {data === undefined ? (
        <Text style={styles.empty}>Loading thread</Text>
      ) : (
        <FlatList
          inverted
          data={newestFirst}
          keyExtractor={(m) => String(m.seq)}
          contentContainerStyle={styles.list}
          renderItem={({ item }) => <Bubble message={item} />}
          // The list is upside down, so its header sits under the newest message.
          ListHeaderComponent={
            showAsks && asks ? (
              <AskCard key={card ?? 'card'} asks={asks} extra={draft} sending={sending} onSend={(text, answers) => onAnswer(text, answers, card)} />
            ) : undefined
          }
          keyboardShouldPersistTaps="handled"
          ListEmptyComponent={<Text style={styles.empty}>No messages yet.</Text>}
        />
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {photos.failed ? <Text style={styles.error}>Remove the photo that failed to send this message.</Text> : null}

      <WorkingPill running={running} working={data?.thread.working} />

      <PhotoTray photos={photos.photos} onRemove={photos.remove} />

      {/* One capsule holds the photo button, the message and the round buttons. */}
      <View style={styles.composer}>
        <AddPhotosButton onPress={photos.choose} disabled={sending || photos.full} />
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          placeholder="Message this thread"
          placeholderTextColor={theme.muted}
          multiline
          editable={!sending}
        />
        {running ? (
          <PressableScale accessibilityRole="button" accessibilityLabel="Stop" hitSlop={6} style={styles.stop} onPress={onStop}>
            <View style={styles.stopSquare} />
          </PressableScale>
        ) : null}
        <PressableScale
          accessibilityRole="button"
          accessibilityLabel="Send"
          hitSlop={6}
          style={[styles.send, !canSend && styles.disabled]}
          onPress={onSend}
          disabled={!canSend}
        >
          <Icon name="arrow.up" size={18} color={theme.inverseInk} fallback={<Text style={styles.sendText}>↑</Text>} />
        </PressableScale>
      </View>
    </KeyboardView>
  );
}

// One message. Yours sit on the right in black, the agent's on the left in grey.
// The corner nearest the sender is tighter, so each bubble points at who said it.
function Bubble({ message }: { message: ThreadMessage }) {
  const mine = message.role === 'user';
  return (
    <View style={[styles.bubbleRow, mine ? styles.rowEnd : styles.rowStart]}>
      <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
        {/* Your own words show as you typed them. The agent's replies are formatted. */}
        {mine ? <Text style={[styles.bubbleText, styles.bubbleTextMine]}>{message.text}</Text> : <Markdown text={message.text} />}
      </View>
    </View>
  );
}

// The round buttons in the composer, and the tight corner on a bubble.
const ROUND = 40;
const TAIL = 6;

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  list: { padding: space.md, gap: space.sm },
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15 },
  bubbleRow: { flexDirection: 'row' },
  rowEnd: { justifyContent: 'flex-end' },
  rowStart: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '88%', borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm },
  bubbleMine: { backgroundColor: theme.inverse, borderBottomRightRadius: TAIL },
  bubbleTheirs: { backgroundColor: theme.surface, borderBottomLeftRadius: TAIL },
  bubbleText: { fontSize: 15, lineHeight: 21, color: theme.ink },
  bubbleTextMine: { color: theme.inverseInk },
  error: { color: theme.danger, paddingHorizontal: space.md, paddingBottom: space.xs, fontSize: 14 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.xs,
    marginHorizontal: space.sm,
    marginBottom: space.sm,
    padding: 6,
    borderRadius: radius.lg + 4,
    backgroundColor: theme.surface,
  },
  input: {
    flex: 1,
    maxHeight: 140,
    minHeight: ROUND,
    paddingHorizontal: space.xs,
    paddingTop: 10,
    paddingBottom: 10,
    fontSize: 16,
    color: theme.ink,
  },
  send: { width: ROUND, height: ROUND, borderRadius: ROUND / 2, backgroundColor: theme.inverse, alignItems: 'center', justifyContent: 'center' },
  sendText: { color: theme.inverseInk, fontWeight: '700', fontSize: 18, lineHeight: 20 },
  stop: {
    width: ROUND,
    height: ROUND,
    borderRadius: ROUND / 2,
    backgroundColor: theme.bg,
    borderWidth: 1.5,
    borderColor: theme.ink,
    alignItems: 'center',
    justifyContent: 'center',
  },
  stopSquare: { width: 12, height: 12, borderRadius: 3, backgroundColor: theme.ink },
  disabled: { opacity: 0.4 },
});
