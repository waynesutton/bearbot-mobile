// The row above the message box: a pill with the thread's login, model and
// effort that opens the picker, then the thread's link buttons, such as its website.
import { Linking, ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from './PressableScale';
import { theme, useEdge, radius, space } from '../lib/theme';

export function ThreadTools({ label, onOpen, links }: { label?: string; onOpen: () => void; links?: { title: string; url: string }[] }) {
  if (!label && !links?.length) return null;
  return (
    <View>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" contentContainerStyle={styles.row}>
        {label ? (
          <ModelPill label={label} onOpen={onOpen} />
        ) : null}
        {links?.map((l) => (
          <PressableScale key={l.url} accessibilityRole="link" accessibilityLabel={l.title} style={styles.link} onPress={() => Linking.openURL(l.url).catch(() => {})}>
            <Text style={styles.linkArrow}>↗</Text>
            <Text style={styles.label} numberOfLines={1}>
              {l.title}
            </Text>
          </PressableScale>
        ))}
      </ScrollView>
    </View>
  );
}

// The pill that names the login, model and effort and opens the picker.
export function ModelPill({ label, onOpen, disabled }: { label: string; onOpen: () => void; disabled?: boolean }) {
  const { ink } = useEdge();
  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={`Model and login: ${label}`} hitSlop={6} style={[styles.pill, { borderColor: ink }]} onPress={onOpen} disabled={disabled}>
      <Text style={styles.label} numberOfLines={1}>
        {label}
      </Text>
      <View style={[styles.caret, { borderColor: ink }]} />
    </PressableScale>
  );
}

const chip = {
  flexDirection: 'row',
  alignItems: 'center',
  gap: space.xs,
  borderRadius: radius.pill,
  paddingHorizontal: space.sm + 2,
  paddingVertical: 8,
  maxWidth: 300,
} as const;

const styles = StyleSheet.create({
  row: { flexDirection: 'row', gap: space.xs, paddingHorizontal: space.sm, paddingBottom: space.xs },
  pill: { ...chip, flexShrink: 1, backgroundColor: theme.bg, borderWidth: 1 },
  link: { ...chip, backgroundColor: theme.surface, borderWidth: 1, borderColor: 'transparent' },
  label: { flexShrink: 1, fontSize: 13, fontWeight: '500', color: theme.ink },
  linkArrow: { fontSize: 13, fontWeight: '600', color: theme.ink },
  // A drawn down arrow: two sides of a small square, turned.
  caret: { width: 6, height: 6, marginBottom: 3, marginLeft: 2, borderRightWidth: 1.5, borderBottomWidth: 1.5, transform: [{ rotate: '45deg' }] },
});
