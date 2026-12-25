// A small copy icon that turns into a tick for a moment once the text is on the clipboard.
import { useEffect, useState } from 'react';
// React Native's own Clipboard, not expo-clipboard: this one is in every build
// already, so copying works after an over the air update.
import { Clipboard, StyleSheet, View } from 'react-native';
import { haptic } from '../lib/motion';
import { edge, theme } from '../lib/theme';
import { DrawnCheck } from './DrawnCheck';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

const COPIED_MS = 1600;

export function CopyButton({ text, label = 'Copy' }: { text: string; label?: string }) {
  // Counts copies, so a second tap restarts the tick's timer.
  const [copies, setCopies] = useState(0);

  useEffect(() => {
    if (!copies) return;
    const timer = setTimeout(() => setCopies(0), COPIED_MS);
    return () => clearTimeout(timer);
  }, [copies]);

  return (
    <PressableScale
      accessibilityRole="button"
      accessibilityLabel={copies ? 'Copied' : label}
      accessibilityLiveRegion="polite"
      hitSlop={6}
      style={styles.button}
      onPress={() => {
        Clipboard.setString(text);
        haptic.success();
        setCopies((n) => n + 1);
      }}
    >
      {copies ? <DrawnCheck size={18} color={theme.running} /> : <Icon name="doc.on.doc" size={16} color={theme.muted} fallback={<Sheets />} />}
    </PressableScale>
  );
}

// Two overlapping sheets, for builds without the system icons.
function Sheets() {
  return (
    <View style={styles.sheets}>
      <View style={[styles.sheet, styles.back]} />
      <View style={[styles.sheet, styles.front]} />
    </View>
  );
}

const styles = StyleSheet.create({
  button: { width: 36, height: 32, alignItems: 'center', justifyContent: 'center' },
  sheets: { width: 15, height: 17 },
  sheet: { position: 'absolute', width: 10, height: 12, borderRadius: 2, borderWidth: 1.5, borderColor: edge.ring, backgroundColor: theme.bg },
  back: { left: 0, top: 0 },
  front: { right: 0, bottom: 0 },
});
