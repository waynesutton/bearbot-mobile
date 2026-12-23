// Pick the button color, for the whole app or for one project. Opened with a project
// it changes that project only, and the project's color wins over the app's.
// Every tap saves at once, and the preview at the top is how it will look.
import { useState } from 'react';
import { Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, useLocalSearchParams } from 'expo-router';
import { Icon } from '../components/Icon';
import { PressableScale } from '../components/PressableScale';
import { colorName, parseHex, projectKey, SWATCHES, type Hex } from '../lib/accent';
import { haptic } from '../lib/motion';
import { edge, radius, space, theme, useEdge } from '../lib/theme';
import { accentFor, useAccent } from '../lib/use-accent';
import { useUiStyle } from '../lib/ui-style';

export default function ColorScreen() {
  const params = useLocalSearchParams<{ id?: string; runnerId?: string; title?: string }>();
  const project = params.id && params.runnerId ? projectKey(params.runnerId, params.id) : undefined;
  const { colors, setAppColor, setProjectColor } = useUiStyle();
  const accent = useAccent(project ? [project] : []);
  const { ink } = useEdge();
  const own = project ? colors.projects[project] : colors.app;
  const [typed, setTyped] = useState(own && !SWATCHES.some((s) => s.hex === own) ? own : '');
  const typedHex = parseHex(typed);

  function pick(hex?: Hex) {
    if (project) setProjectColor(project, hex);
    else setAppColor(hex);
  }

  // A short code is also the start of a long one, so while typing only a full one counts.
  function onType(text: string) {
    setTyped(text);
    const hex = parseHex(text);
    if (hex && text.trim().replace('#', '').length === 6 && hex !== own) {
      haptic.select();
      pick(hex);
    }
  }

  const status = own
    ? `${colorName(own)}${project ? ', only in this project' : ', everywhere a project has no color of its own'}`
    : project
      ? `Using the app color${colors.app ? `, ${colorName(colors.app)}` : ''}`
      : 'Using the default colors';

  return (
    <ScrollView style={styles.wrap} contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets>
      <Stack.Screen options={{ title: project ? 'Project color' : 'App color' }} />
      {project && params.title ? <Text accessibilityRole="header" style={styles.project} numberOfLines={2}>{params.title}</Text> : null}

      <View accessible accessibilityLabel={`Preview. ${status}`} style={styles.preview}>
        <View style={[styles.bubble, styles.theirs]}>
          <Text style={styles.bubbleText}>Which color should I use?</Text>
        </View>
        <View style={[styles.bubble, styles.mine, { backgroundColor: accent.mine }]}>
          <Text style={[styles.bubbleText, { color: accent.mineInk }]}>This one looks good</Text>
        </View>
        <View style={styles.composer}>
          <Text style={styles.placeholder}>Message this thread</Text>
          <View style={[styles.send, { backgroundColor: accent.fill }]}>
            <Icon name="arrow.up" size={16} color={accent.ink} fallback={<Text style={[styles.arrow, { color: accent.ink }]}>↑</Text>} />
          </View>
        </View>
      </View>
      <Text style={styles.status}>{status}</Text>

      <View style={styles.grid} accessibilityRole="radiogroup">
        {SWATCHES.map(({ name, hex }) => {
          const on = own === hex;
          return (
            <Pressable
              key={hex}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              accessibilityLabel={name}
              style={({ pressed }) => [styles.cell, pressed && styles.pressed]}
              onPress={() => {
                if (!on) haptic.select();
                setTyped('');
                pick(hex);
              }}
            >
              <View style={[styles.ring, { borderColor: on ? ink : 'transparent' }]}>
                <View style={[styles.swatch, { backgroundColor: accentFor(hex).fill }]} />
              </View>
              <Text style={[styles.swatchName, on && styles.swatchNameOn]}>{name}</Text>
            </Pressable>
          );
        })}
      </View>

      <View style={styles.custom}>
        <Text style={styles.customLabel}>Your own</Text>
        <TextInput
          style={styles.input}
          value={typed}
          onChangeText={onType}
          onSubmitEditing={() => typedHex && pick(typedHex)}
          placeholder="#FF6B35"
          placeholderTextColor={theme.muted}
          accessibilityLabel="Your own color, as a hex code"
          autoCapitalize="characters"
          autoCorrect={false}
          maxLength={9}
          returnKeyType="done"
        />
        <View style={[styles.customDot, typedHex ? { backgroundColor: accentFor(typedHex).fill } : styles.customEmpty]} />
      </View>

      {own ? (
        <PressableScale
          accessibilityRole="button"
          style={styles.reset}
          onPress={() => {
            setTyped('');
            pick(undefined);
          }}
        >
          <Text style={styles.resetText}>{project ? 'Reset to app color' : 'Reset to default'}</Text>
        </PressableScale>
      ) : null}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  content: { padding: space.md, gap: space.md, paddingBottom: space.lg * 2 },
  project: { fontSize: 22, lineHeight: 28, fontWeight: '600', color: theme.ink, letterSpacing: -0.3 },
  preview: { gap: space.sm, padding: space.md, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: edge.line },
  bubble: { maxWidth: '88%', borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm },
  theirs: { alignSelf: 'flex-start', backgroundColor: theme.surface, borderBottomLeftRadius: 6 },
  mine: { alignSelf: 'flex-end', borderBottomRightRadius: 6 },
  bubbleText: { fontSize: 15, lineHeight: 21, color: theme.ink },
  composer: { flexDirection: 'row', alignItems: 'center', marginTop: space.xs, padding: 6, paddingLeft: space.md, borderRadius: radius.pill, backgroundColor: theme.surface },
  placeholder: { flex: 1, fontSize: 15, color: theme.muted },
  send: { width: 36, height: 36, borderRadius: 18, alignItems: 'center', justifyContent: 'center' },
  arrow: { fontWeight: '700', fontSize: 17, lineHeight: 19 },
  status: { fontSize: 14, lineHeight: 20, color: theme.muted, textAlign: 'center' },
  // Two rows of five.
  grid: { flexDirection: 'row', flexWrap: 'wrap', rowGap: space.md },
  cell: { width: '20%', alignItems: 'center', gap: 4 },
  ring: { padding: 3, borderWidth: 2, borderRadius: radius.pill },
  swatch: { width: 44, height: 44, borderRadius: 22 },
  swatchName: { fontSize: 12, color: theme.muted },
  swatchNameOn: { color: theme.ink, fontWeight: '600' },
  custom: { flexDirection: 'row', alignItems: 'center', gap: space.sm, minHeight: 52, paddingHorizontal: space.md, borderRadius: radius.lg, backgroundColor: theme.surface },
  customLabel: { fontSize: 16, fontWeight: '500', color: theme.ink },
  input: { flex: 1, minHeight: 52, fontSize: 16, color: theme.ink, textAlign: 'right' },
  customDot: { width: 24, height: 24, borderRadius: 12 },
  customEmpty: { borderWidth: 1.5, borderColor: edge.ring },
  reset: { minHeight: 50, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.fill },
  resetText: { fontSize: 16, fontWeight: '600', color: theme.ink },
  pressed: { opacity: 0.6 },
});
