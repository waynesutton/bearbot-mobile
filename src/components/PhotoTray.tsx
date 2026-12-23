// Photos waiting to go with the next message, above the composer. Each one
// uploads as soon as it's picked, so it shows a spinner until it's ready.
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { FadeIn, FadeOut, LinearTransition } from 'react-native-reanimated';
import { edge, radius, space } from '../lib/theme';
import { useAccent } from '../lib/use-accent';
import { EASE_IN_OUT_FN, EASE_OUT_FN } from '../lib/motion';

// A picked photo fades in, a removed one fades out, and the rest slide over to
// close the gap. Reduce Motion turns these off (Reanimated's default).
const photoIn = FadeIn.duration(180).easing(EASE_OUT_FN);
const photoOut = FadeOut.duration(150).easing(EASE_OUT_FN);
const photoMove = LinearTransition.duration(200).easing(EASE_IN_OUT_FN);

export type TrayPhoto = {
  key: string;
  uri: string;
  mimeType: string;
  status: 'uploading' | 'ready' | 'failed';
  storageId?: string;
};

export function PhotoTray({ photos, onRemove }: { photos: TrayPhoto[]; onRemove: (key: string) => void }) {
  const accent = useAccent();
  if (!photos.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tray} contentContainerStyle={styles.content}>
      {photos.map((p, i) => (
        <Animated.View
          key={p.key}
          entering={photoIn}
          exiting={photoOut}
          layout={photoMove}
          style={[styles.item, p.status === 'failed' && styles.itemFailed]}
        >
          <Image source={{ uri: p.uri }} style={styles.thumb} accessibilityLabel={`Picture ${i + 1}`} />
          {p.status === 'uploading' ? (
            <View style={styles.overlay}>
              <ActivityIndicator color="#FFFFFF" />
            </View>
          ) : null}
          {p.status === 'failed' ? (
            <View style={styles.overlay}>
              <Text style={styles.failed}>Failed</Text>
            </View>
          ) : null}
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove picture ${i + 1}`} hitSlop={8} style={[styles.remove, { backgroundColor: accent.fill }]} onPress={() => onRemove(p.key)}>
            <Text style={[styles.removeText, { color: accent.ink }]}>×</Text>
          </Pressable>
        </Animated.View>
      ))}
    </ScrollView>
  );
}

const SIZE = 64;

const styles = StyleSheet.create({
  tray: { flexGrow: 0 },
  content: { paddingHorizontal: space.sm, paddingTop: space.sm, gap: space.sm },
  item: { width: SIZE, height: SIZE, borderRadius: radius.md, overflow: 'hidden', borderWidth: 1, borderColor: edge.line },
  itemFailed: { borderColor: edge.danger },
  thumb: { width: '100%', height: '100%' },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(10,10,10,0.45)', alignItems: 'center', justifyContent: 'center' },
  failed: { color: '#FFFFFF', fontSize: 12, fontWeight: '600' },
  remove: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { fontSize: 14, lineHeight: 16, fontWeight: '700' },
});
