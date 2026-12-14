// One thread: the newest messages, a composer with photos, and Stop while the agent runs.
import { useEffect, useRef, useState } from 'react';
import { ActionSheetIOS, FlatList, KeyboardAvoidingView, Platform, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { useMutation, useQuery } from 'convex/react';
import type { ImagePickerAsset } from 'expo-image-picker';
import { loadPicker, photosAvailable } from '../../lib/picker';
import {
  phoneDiscardImage,
  phoneImageUploadUrl,
  phoneInterrupt,
  phoneMarkSeen,
  phoneSend,
  phoneThread,
  type ThreadMessage,
} from '../../lib/api';
import { usePairedSession } from '../../lib/session';
import { MAX_PHOTOS, uploadPhoto, withPictureMarkers } from '../../lib/uploads';
import { PhotoTray, type TrayPhoto } from '../../components/PhotoTray';
import { theme, radius, space } from '../../lib/theme';

export default function ThreadScreen() {
  const session = usePairedSession();
  const { id } = useLocalSearchParams<{ id: string }>();
  const threadId = String(id);

  const data = useQuery(phoneThread, { token: session.token, threadId });
  const markSeen = useMutation(phoneMarkSeen);
  const send = useMutation(phoneSend);
  const interrupt = useMutation(phoneInterrupt);
  const getUploadUrl = useMutation(phoneImageUploadUrl);
  const discardImage = useMutation(phoneDiscardImage);

  const [draft, setDraft] = useState('');
  const [sending, setSending] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [photos, setPhotos] = useState<TrayPhoto[]>([]);
  const seenFor = useRef<string | null>(null);
  const nextPhotoKey = useRef(0);
  // Photos removed while still uploading: their upload is taken back when it finishes.
  const removedPhotos = useRef(new Set<string>());

  // Mark the thread read once per visit, when it has unread activity.
  useEffect(() => {
    if (!data?.thread.unread || seenFor.current === threadId) return;
    seenFor.current = threadId;
    markSeen({ token: session.token, threadId, change: { markSeen: true } }).catch(() => {
      // Not critical: the thread stays unread until the next visit.
    });
  }, [data?.thread.unread, markSeen, session.token, threadId]);

  // Each photo uploads as soon as it's picked, so Send doesn't wait on it later.
  function addPhotos(assets: ImagePickerAsset[]) {
    const room = MAX_PHOTOS - photos.length;
    const added: TrayPhoto[] = assets.slice(0, room).map((a) => ({
      key: String(nextPhotoKey.current++),
      uri: a.uri,
      mimeType: a.mimeType ?? 'image/jpeg',
      status: 'uploading',
    }));
    if (assets.length > room) setError(`A message can carry ${MAX_PHOTOS} photos at most.`);
    setPhotos((prev) => [...prev, ...added]);
    for (const p of added) {
      uploadPhoto(() => getUploadUrl({ token: session.token }), p.uri, p.mimeType)
        .then((storageId) => {
          if (removedPhotos.current.has(p.key)) {
            discardImage({ token: session.token, storageId }).catch(() => {});
            return;
          }
          setPhotos((prev) => prev.map((x) => (x.key === p.key ? { ...x, status: 'ready', storageId } : x)));
        })
        .catch((e) => {
          setPhotos((prev) => prev.map((x) => (x.key === p.key ? { ...x, status: 'failed' } : x)));
          setError(e instanceof Error ? e.message : 'Could not upload the photo.');
        });
    }
  }

  function removePhoto(key: string) {
    const photo = photos.find((p) => p.key === key);
    removedPhotos.current.add(key);
    setPhotos((prev) => prev.filter((p) => p.key !== key));
    if (photo?.storageId) discardImage({ token: session.token, storageId: photo.storageId }).catch(() => {});
  }

  async function pickFromLibrary() {
    const ImagePicker = await loadPicker();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.8,
      // Hands back JPEG instead of HEIC, which every agent can read.
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    if (!result.canceled) addPhotos(result.assets);
  }

  async function takePhoto() {
    const ImagePicker = await loadPicker();
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      setError('Bearbot needs camera access to take a photo. Turn it on in iPhone Settings, Bearbot.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!result.canceled) addPhotos(result.assets);
  }

  function choosePhotos() {
    setError(null);
    ActionSheetIOS.showActionSheetWithOptions({ options: ['Cancel', 'Photo library', 'Take photo'], cancelButtonIndex: 0 }, (index) => {
      if (index === 1) pickFromLibrary().catch((e) => setError(e instanceof Error ? e.message : 'Could not open your photos.'));
      if (index === 2) takePhoto().catch((e) => setError(e instanceof Error ? e.message : 'Could not open the camera.'));
    });
  }

  const uploading = photos.some((p) => p.status === 'uploading');
  const failed = photos.some((p) => p.status === 'failed');
  const ready = photos.filter((p) => p.status === 'ready' && p.storageId);
  const canSend = !sending && !uploading && !failed && Boolean(draft.trim() || ready.length);

  async function onSend() {
    if (!canSend) return;
    const images = ready.map((p) => p.storageId as string);
    const text = withPictureMarkers(draft, images.length);
    setSending(true);
    setError(null);
    try {
      await send({ token: session.token, threadId, text, ...(images.length ? { images } : {}) });
      setDraft('');
      setPhotos([]);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not send. Try again.');
    } finally {
      setSending(false);
    }
  }

  async function onStop() {
    setError(null);
    try {
      await interrupt({ token: session.token, threadId });
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Could not stop the thread.');
    }
  }

  const running = data?.thread.status === 'running';
  // The newest message first, for an inverted list that opens at the bottom.
  const newestFirst: ThreadMessage[] = data ? [...data.messages].sort((a, b) => b.seq - a.seq) : [];

  return (
    <KeyboardAvoidingView style={styles.wrap} behavior={Platform.OS === 'ios' ? 'padding' : undefined} keyboardVerticalOffset={90}>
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
          ListEmptyComponent={<Text style={styles.empty}>No messages yet.</Text>}
        />
      )}

      {error ? <Text style={styles.error}>{error}</Text> : null}
      {failed ? <Text style={styles.error}>Remove the photo that failed to send this message.</Text> : null}

      <PhotoTray photos={photos} onRemove={removePhoto} />

      <View style={styles.composer}>
        {photosAvailable ? (
          <Pressable
            accessibilityRole="button"
            accessibilityLabel="Add photos"
            style={[styles.add, (sending || photos.length >= MAX_PHOTOS) && styles.disabled]}
            onPress={choosePhotos}
            disabled={sending || photos.length >= MAX_PHOTOS}
          >
            <Text style={styles.addText}>+</Text>
          </Pressable>
        ) : null}
        {running ? (
          <Pressable accessibilityRole="button" style={styles.stop} onPress={onStop}>
            <Text style={styles.stopText}>Stop</Text>
          </Pressable>
        ) : null}
        <TextInput
          style={styles.input}
          value={draft}
          onChangeText={setDraft}
          placeholder="Message this thread"
          placeholderTextColor={theme.muted}
          multiline
          editable={!sending}
        />
        <Pressable
          accessibilityRole="button"
          style={[styles.send, !canSend && styles.disabled]}
          onPress={onSend}
          disabled={!canSend}
        >
          <Text style={styles.sendText}>Send</Text>
        </Pressable>
      </View>
    </KeyboardAvoidingView>
  );
}

// One message. Yours sit on the right in black, the agent's on the left in grey.
function Bubble({ message }: { message: ThreadMessage }) {
  const mine = message.role === 'user';
  return (
    <View style={[styles.bubbleRow, mine ? styles.rowEnd : styles.rowStart]}>
      <View style={[styles.bubble, mine ? styles.bubbleMine : styles.bubbleTheirs]}>
        <Text style={[styles.bubbleText, mine && styles.bubbleTextMine]}>{message.text}</Text>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  list: { padding: space.md, gap: space.sm },
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15 },
  bubbleRow: { flexDirection: 'row' },
  rowEnd: { justifyContent: 'flex-end' },
  rowStart: { justifyContent: 'flex-start' },
  bubble: { maxWidth: '82%', borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: space.sm },
  bubbleMine: { backgroundColor: theme.inverse },
  bubbleTheirs: { backgroundColor: theme.surface },
  bubbleText: { fontSize: 15, lineHeight: 21, color: theme.ink },
  bubbleTextMine: { color: theme.inverseInk },
  error: { color: theme.danger, paddingHorizontal: space.md, paddingBottom: space.xs, fontSize: 14 },
  composer: {
    flexDirection: 'row',
    alignItems: 'flex-end',
    gap: space.sm,
    padding: space.sm,
    borderTopWidth: StyleSheet.hairlineWidth,
    borderTopColor: theme.line,
  },
  input: {
    flex: 1,
    maxHeight: 140,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: radius.md,
    paddingHorizontal: space.md,
    paddingVertical: space.sm,
    fontSize: 16,
    color: theme.ink,
  },
  send: { backgroundColor: theme.inverse, borderRadius: radius.md, paddingHorizontal: space.md, paddingVertical: 12 },
  sendText: { color: theme.inverseInk, fontWeight: '600', fontSize: 15 },
  add: { borderWidth: 1, borderColor: theme.line, borderRadius: radius.md, width: 44, alignItems: 'center', justifyContent: 'center', paddingVertical: 8 },
  addText: { color: theme.ink, fontSize: 24, lineHeight: 28, fontWeight: '400' },
  stop: { borderWidth: 1, borderColor: theme.ink, borderRadius: radius.md, paddingHorizontal: space.sm, paddingVertical: 12 },
  stopText: { color: theme.ink, fontWeight: '600', fontSize: 15 },
  disabled: { opacity: 0.4 },
});
