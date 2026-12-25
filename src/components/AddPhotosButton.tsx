// The + button next to a message box, and the menu it opens: what to attach.
// The menu grows out of the button, at the bottom left, not from the middle of
// the screen. Hidden on builds without the photo picker.
import { useRef, useState, type ComponentRef, type ReactNode } from 'react';
import { Keyboard, Modal, Pressable, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import Animated, { useReducedMotion } from 'react-native-reanimated';
import { PressableScale } from './PressableScale';
import { clipboardAvailable, documentScanAvailable, filePickerAvailable, photosAvailable } from '../lib/picker';
import { videosAvailable } from '../lib/video-tools';
import { EASE_OUT, haptic } from '../lib/motion';
import { edge, theme, radius, space } from '../lib/theme';
import { Icon } from './Icon';

const IN_MS = 170;
const OUT_MS = 110;
// The colors of the round icons, as on the iPhone's own attach menu.
const GREEN = '#34A853';
const GREY = '#8E8E93';
const YELLOW = '#F4B400';
const BLUE = '#1A73E8';
const PURPLE = '#7E57C2';
const RED = '#E5484D';
const TEAL = '#12A594';

export function AddPhotosButton({ onLibrary, onVideos, onCamera, onRecord, onScan, onFiles, onPaste, disabled }: { onLibrary: () => void; onVideos: () => void; onCamera: () => void; onRecord: () => void; onScan: () => void; onFiles: () => void; onPaste: () => void; disabled: boolean }) {
  const button = useRef<ComponentRef<typeof View>>(null);
  const window = useWindowDimensions();
  const reduced = useReducedMotion();
  // Where the button is on screen, so the menu can sit just above it.
  const [anchor, setAnchor] = useState<{ x: number; y: number } | null>(null);
  const [shown, setShown] = useState(false);
  // The picker can only open once the menu has gone, so the choice waits here.
  const pending = useRef<(() => void) | null>(null);

  if (!photosAvailable) return null;

  function measure() {
    const show = (x: number, y: number) => {
      setAnchor({ x, y });
      requestAnimationFrame(() => setShown(true));
    };
    const node = button.current as (ComponentRef<typeof View> & { measureInWindow?: (done: (x: number, y: number) => void) => void }) | null;
    if (!node) return;
    if (typeof node.getBoundingClientRect === 'function') {
      const box = node.getBoundingClientRect();
      show(box.x, box.y);
    } else {
      // Older builds measure this way.
      node.measureInWindow?.(show);
    }
  }

  function open() {
    haptic.select();
    // The keyboard goes first: the button moves down with it, and the menu follows the button.
    if (Keyboard.isVisible()) {
      Keyboard.dismiss();
      setTimeout(measure, 280);
    } else {
      measure();
    }
  }

  function close(then?: () => void) {
    pending.current = then ?? null;
    setShown(false);
    setTimeout(() => setAnchor(null), OUT_MS);
  }

  function gone() {
    const run = pending.current;
    pending.current = null;
    run?.();
  }

  return (
    <>
      <View ref={button} collapsable={false}>
        <PressableScale accessibilityRole="button" accessibilityLabel="Attach" style={[styles.add, disabled && styles.disabled]} onPress={open} disabled={disabled}>
          <Icon name="plus" size={18} color={theme.ink} fallback={<Text style={styles.plus}>+</Text>} />
        </PressableScale>
      </View>
      <Modal transparent visible={anchor !== null} animationType="none" onRequestClose={() => close()} onDismiss={gone}>
        <Pressable style={StyleSheet.absoluteFill} accessibilityLabel="Close" onPress={() => close()} />
        {anchor ? (
          <Animated.View
            accessibilityViewIsModal
            style={[
              styles.menu,
              { left: Math.max(space.sm, anchor.x - 4), bottom: window.height - anchor.y + space.xs },
              {
                opacity: shown ? 1 : 0,
                transform: [{ scale: shown || reduced ? 1 : 0.9 }],
                transformOrigin: 'bottom left',
                transitionProperty: ['opacity', 'transform'],
                transitionDuration: shown ? IN_MS : OUT_MS,
                transitionTimingFunction: EASE_OUT,
              },
            ]}
          >
            <Row label="Photo" color={GREEN} glyph={<PhotoGlyph />} onPress={() => close(onLibrary)} />
            <Row label="Video" color={TEAL} glyph={<PlayGlyph />} note={videosAvailable ? 'Up to 5 minutes' : 'Needs a cable install'} onPress={videosAvailable ? () => close(onVideos) : undefined} />
            <Row label="Paste image" color={PURPLE} glyph={<ClipboardGlyph />} note={clipboardAvailable ? undefined : 'Needs a cable install'} onPress={clipboardAvailable ? () => close(onPaste) : undefined} />
            <Row label="Take photo" color={GREY} glyph={<CameraGlyph />} onPress={() => close(onCamera)} />
            <Row label="Record video" color={RED} glyph={<RecordGlyph />} note={videosAvailable ? 'Up to 1 minute' : 'Needs a cable install'} onPress={videosAvailable ? () => close(onRecord) : undefined} />
            <Row label="Scan document" color={YELLOW} glyph={<PageGlyph />} note={documentScanAvailable ? undefined : 'Needs a cable install'} onPress={documentScanAvailable ? () => close(onScan) : undefined} />
            <Row label="Choose file" color={BLUE} glyph={<FolderGlyph />} note={filePickerAvailable ? 'Images, MD, PDF, SVG, HTML' : 'Needs a cable install'} onPress={filePickerAvailable ? () => close(onFiles) : undefined} />
          </Animated.View>
        ) : null}
      </Modal>
    </>
  );
}

// A row with no onPress is something this build can't do yet: it shows dimmed, with why.
function Row({ label, color, glyph, note, onPress }: { label: string; color: string; glyph: ReactNode; note?: string; onPress?: () => void }) {
  return (
    <Pressable
      accessibilityRole="menuitem"
      accessibilityState={{ disabled: !onPress }}
      disabled={!onPress}
      style={({ pressed }) => [styles.row, pressed && styles.rowPressed, !onPress && styles.rowOff]}
      onPress={onPress}
    >
      <View style={[styles.badge, { backgroundColor: color }]}>{glyph}</View>
      <View>
        <Text style={styles.rowText}>{label}</Text>
        {note ? <Text style={styles.rowNote}>{note}</Text> : null}
      </View>
    </Pressable>
  );
}

// Small white drawings, for builds without the iPhone's system icons.
function PhotoGlyph() {
  return (
    <View style={styles.photo}>
      <View style={styles.photoSun} />
    </View>
  );
}
function ClipboardGlyph() {
  return (
    <View style={styles.clipboard}>
      <View style={styles.clipboardClip} />
    </View>
  );
}
function CameraGlyph() {
  return (
    <View style={styles.camera}>
      <View style={styles.cameraLens} />
    </View>
  );
}
function PlayGlyph() {
  return <View style={styles.play} />;
}
function RecordGlyph() {
  return (
    <View style={styles.record}>
      <View style={styles.recordDot} />
    </View>
  );
}
function PageGlyph() {
  return (
    <View style={styles.page}>
      <View style={styles.pageLine} />
      <View style={styles.pageLine} />
    </View>
  );
}
function FolderGlyph() {
  return (
    <View>
      <View style={styles.folderTab} />
      <View style={styles.folder} />
    </View>
  );
}

const BADGE = 36;
const WHITE = '#FFFFFF';

const styles = StyleSheet.create({
  add: { borderWidth: 1, borderColor: edge.line, borderRadius: radius.pill, backgroundColor: theme.bg, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  plus: { color: theme.ink, fontSize: 24, lineHeight: 28, fontWeight: '400' },
  disabled: { opacity: 0.4 },
  menu: {
    position: 'absolute',
    width: 250,
    paddingVertical: space.xs,
    borderRadius: radius.lg + 4,
    backgroundColor: theme.raised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: edge.line,
    shadowColor: '#000',
    shadowOpacity: 0.16,
    shadowRadius: 24,
    shadowOffset: { width: 0, height: 10 },
  },
  row: { flexDirection: 'row', alignItems: 'center', gap: space.sm + 4, paddingHorizontal: space.md, paddingVertical: 9 },
  rowPressed: { backgroundColor: theme.surface },
  rowOff: { opacity: 0.45 },
  rowText: { fontSize: 17, color: theme.ink },
  rowNote: { fontSize: 12, color: theme.muted, marginTop: 1 },
  badge: { width: BADGE, height: BADGE, borderRadius: BADGE / 2, alignItems: 'center', justifyContent: 'center' },
  photo: { width: 18, height: 14, borderRadius: 3, borderWidth: 2, borderColor: WHITE, alignItems: 'flex-end' },
  photoSun: { width: 4, height: 4, borderRadius: 2, backgroundColor: WHITE, margin: 1 },
  clipboard: { width: 14, height: 17, borderRadius: 3, borderWidth: 2, borderColor: WHITE, alignItems: 'center' },
  clipboardClip: { width: 6, height: 4, borderRadius: 1, backgroundColor: WHITE, marginTop: -3 },
  camera: { width: 18, height: 13, borderRadius: 3, backgroundColor: WHITE, alignItems: 'center', justifyContent: 'center' },
  cameraLens: { width: 6, height: 6, borderRadius: 3, backgroundColor: GREY },
  play: { width: 0, height: 0, marginLeft: 3, borderTopWidth: 7, borderBottomWidth: 7, borderLeftWidth: 12, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: WHITE },
  record: { width: 18, height: 18, borderRadius: 9, borderWidth: 2, borderColor: WHITE, alignItems: 'center', justifyContent: 'center' },
  recordDot: { width: 8, height: 8, borderRadius: 4, backgroundColor: WHITE },
  page: { width: 13, height: 16, borderRadius: 2, backgroundColor: WHITE, justifyContent: 'center', gap: 2, paddingHorizontal: 2 },
  pageLine: { height: 2, borderRadius: 1, backgroundColor: YELLOW },
  folderTab: { width: 8, height: 3, borderTopLeftRadius: 2, borderTopRightRadius: 2, backgroundColor: WHITE },
  folder: { width: 18, height: 11, borderRadius: 2, borderTopLeftRadius: 0, backgroundColor: WHITE },
});
