// A photo on the whole screen: pinch to zoom, drag to move around, Close to leave.
// Only Close leaves, since a stray tap while zoomed in would lose your place.
import { useState } from 'react';
import { Image, Modal, PixelRatio, Pressable, ScrollView, StyleSheet, Text, useWindowDimensions, View, type ImageURISource } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { fitPhoto, maxPhotoZoom, type Size } from '../lib/photo-zoom';
import { radius, space } from '../lib/theme';

// iOS shrinks a photo to the size it's laid out at, so one laid out to fit the screen
// goes soft when you zoom. Lay it out this many times bigger, then draw it back down.
const DETAIL = 2;

export function PhotoViewer({ source, label, onClose }: { source: ImageURISource; label: string; onClose: () => void }) {
  const { width, height: windowHeight } = useWindowDimensions();
  // Below the clock. iOS blurs what scrolls under it, which hid the top lines of a long screenshot.
  const { top } = useSafeAreaInsets();
  const height = windowHeight - top;
  const screen = { width, height };
  const [photo, setPhoto] = useState<Size>();
  const fit = fitPhoto(photo, screen);
  const drawn = { width: width * DETAIL, height: height * DETAIL };

  return (
    <Modal onRequestClose={onClose} animationType="fade">
      <View style={styles.viewer}>
        <ScrollView
          style={{ marginTop: top }}
          contentContainerStyle={fit}
          centerContent
          maximumZoomScale={maxPhotoZoom(photo, screen, PixelRatio.get())}
          showsHorizontalScrollIndicator={false}
          showsVerticalScrollIndicator={false}
        >
          {/* The frame takes the photo's shape once it's known. The Image keeps its size, because a new size downloads it again. */}
          <View style={[styles.frame, fit]}>
            <Image
              source={source}
              resizeMode="contain"
              accessible
              accessibilityRole="image"
              accessibilityLabel={label}
              onLoad={(event) => setPhoto({ width: event.nativeEvent.source.width, height: event.nativeEvent.source.height })}
              style={[styles.photo, drawn, { left: (fit.width - drawn.width) / 2, top: (fit.height - drawn.height) / 2 }]}
            />
          </View>
        </ScrollView>
        <Pressable accessibilityRole="button" accessibilityLabel="Close picture" hitSlop={space.sm} style={[styles.close, { top }]} onPress={onClose}>
          <Text style={styles.closeText}>Close</Text>
        </Pressable>
      </View>
    </Modal>
  );
}

const styles = StyleSheet.create({
  viewer: { flex: 1, backgroundColor: '#000' },
  frame: { overflow: 'hidden' },
  photo: { position: 'absolute', transform: [{ scale: 1 / DETAIL }] },
  // Black behind the word, so it still reads when a white picture is zoomed under it.
  close: { position: 'absolute', right: space.sm, paddingHorizontal: space.md, paddingVertical: space.sm, borderRadius: radius.pill, backgroundColor: 'rgba(0,0,0,0.7)' },
  closeText: { color: '#fff' },
});
