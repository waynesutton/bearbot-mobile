// Photos waiting to go with the next message, above the composer. Each one
// uploads as soon as it's picked, so it shows a spinner until it's ready.
import { ActivityIndicator, Image, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { theme, radius, space } from '../lib/theme';

export type TrayPhoto = {
  key: string;
  uri: string;
  mimeType: string;
  status: 'uploading' | 'ready' | 'failed';
  storageId?: string;
};

export function PhotoTray({ photos, onRemove }: { photos: TrayPhoto[]; onRemove: (key: string) => void }) {
  if (!photos.length) return null;
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={styles.tray} contentContainerStyle={styles.content}>
      {photos.map((p, i) => (
        <View key={p.key} style={[styles.item, p.status === 'failed' && styles.itemFailed]}>
          <Image source={{ uri: p.uri }} style={styles.thumb} accessibilityLabel={`Picture ${i + 1}`} />
          {p.status === 'uploading' ? (
            <View style={styles.overlay}>
              <ActivityIndicator color={theme.inverseInk} />
            </View>
          ) : null}
          {p.status === 'failed' ? (
            <View style={styles.overlay}>
              <Text style={styles.failed}>Failed</Text>
            </View>
          ) : null}
          <Pressable accessibilityRole="button" accessibilityLabel={`Remove picture ${i + 1}`} hitSlop={8} style={styles.remove} onPress={() => onRemove(p.key)}>
            <Text style={styles.removeText}>×</Text>
          </Pressable>
        </View>
      ))}
    </ScrollView>
  );
}

const SIZE = 64;

const styles = StyleSheet.create({
  tray: { flexGrow: 0, borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.line },
  content: { paddingHorizontal: space.sm, paddingTop: space.sm, gap: space.sm },
  item: { width: SIZE, height: SIZE, borderRadius: radius.sm, overflow: 'hidden', borderWidth: 1, borderColor: theme.line },
  itemFailed: { borderColor: theme.danger },
  thumb: { width: '100%', height: '100%' },
  overlay: { position: 'absolute', top: 0, right: 0, bottom: 0, left: 0, backgroundColor: 'rgba(10,10,10,0.45)', alignItems: 'center', justifyContent: 'center' },
  failed: { color: theme.inverseInk, fontSize: 12, fontWeight: '600' },
  remove: {
    position: 'absolute',
    top: 3,
    right: 3,
    width: 20,
    height: 20,
    borderRadius: 10,
    backgroundColor: theme.inverse,
    alignItems: 'center',
    justifyContent: 'center',
  },
  removeText: { color: theme.inverseInk, fontSize: 14, lineHeight: 16, fontWeight: '700' },
});
