// The photo button next to a message box. Hidden on builds without the photo picker.
import { StyleSheet, Text } from 'react-native';
import { PressableScale } from './PressableScale';
import { photosAvailable } from '../lib/picker';
import { theme, radius } from '../lib/theme';
import { Icon } from './Icon';

export function AddPhotosButton({ onPress, disabled }: { onPress: () => void; disabled: boolean }) {
  if (!photosAvailable) return null;
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel="Add photos" style={[styles.add, disabled && styles.disabled]} onPress={onPress} disabled={disabled}>
      <Icon name="photo.badge.plus" size={20} color={theme.ink} fallback={<Text style={styles.plus}>+</Text>} />
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  add: { borderWidth: 1, borderColor: theme.line, borderRadius: radius.pill, backgroundColor: theme.bg, width: 40, height: 40, alignItems: 'center', justifyContent: 'center' },
  plus: { color: theme.ink, fontSize: 24, lineHeight: 28, fontWeight: '400' },
  disabled: { opacity: 0.4 },
});
