// Settings, Header icons: pick which icons the home header shows and their order.
// Every tap saves at once, and the preview at the top is the header as it will look.
import { Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import { HEADER_ICONS, HeaderIcon } from '../components/HeaderIcon';
import { Icon } from '../components/Icon';
import { addIcon, DEFAULT_HEADER, hiddenIcons, isDefaultHeader, isLocked, MAX_HEADER, moveIcon, removeIcon, type HeaderId } from '../lib/header-icons';
import { haptic } from '../lib/motion';
import { useUiStyle } from '../lib/ui-style';
import { edge, radius, space, theme } from '../lib/theme';

export default function HeaderIconsScreen() {
  const { header, setHeader } = useUiStyle();
  const full = header.length >= MAX_HEADER;
  function change(next: HeaderId[]) {
    haptic.select();
    setHeader(next);
  }

  return (
    <ScrollView style={styles.wrap} contentContainerStyle={styles.content}>
      <View accessible accessibilityLabel={`Header preview: ${header.map(id => HEADER_ICONS[id].label).join(', ')}`} style={styles.preview}>
        {header.map(id => <View key={id} style={styles.cell}><HeaderIcon id={id} color={theme.ink} /></View>)}
      </View>

      <Text accessibilityRole="header" style={styles.section}>In the header</Text>
      {header.map((id, index) => {
        const { label } = HEADER_ICONS[id];
        return <Animated.View key={id} layout={LinearTransition.duration(180)} style={styles.row}>
          <View style={styles.cell}><HeaderIcon id={id} color={theme.ink} /></View>
          <View style={styles.text}>
            <Text style={styles.name}>{label}</Text>
            {isLocked(id) && <Text style={styles.detail}>Always shown</Text>}
          </View>
          <Action label={`Move ${label} earlier`} symbol="chevron.up" glyph="↑" disabled={index === 0} onPress={() => change(moveIcon(header, id, -1))} />
          <Action label={`Move ${label} later`} symbol="chevron.down" glyph="↓" disabled={index === header.length - 1} onPress={() => change(moveIcon(header, id, 1))} />
          {isLocked(id) ? <View style={styles.cell} /> :
            <Action label={`Remove ${label}`} symbol="minus.circle" glyph="−" onPress={() => change(removeIcon(header, id))} />}
        </Animated.View>;
      })}

      <Text accessibilityRole="header" style={styles.section}>More icons</Text>
      <Text style={styles.detail}>
        {full ? `The header holds ${MAX_HEADER} icons. Remove one to add another.` : 'Anything not in the header stays in the menu.'}
      </Text>
      {hiddenIcons(header).map(id => {
        const { label } = HEADER_ICONS[id];
        return <Animated.View key={id} layout={LinearTransition.duration(180)} style={styles.row}>
          <View style={styles.cell}><HeaderIcon id={id} color={theme.muted} /></View>
          <View style={styles.text}><Text style={styles.name}>{label}</Text></View>
          <Action label={`Add ${label}`} symbol="plus.circle" glyph="+" disabled={full} onPress={() => change(addIcon(header, id))} />
        </Animated.View>;
      })}

      {!isDefaultHeader(header) && <Pressable accessibilityRole="button" style={({ pressed }) => [styles.reset, pressed && styles.pressed]}
        onPress={() => change([...DEFAULT_HEADER])}>
        <Text style={styles.name}>Reset to default</Text>
      </Pressable>}
    </ScrollView>
  );
}

function Action({ label, symbol, glyph, disabled = false, onPress }: {
  label: string; symbol: 'chevron.up' | 'chevron.down' | 'minus.circle' | 'plus.circle'; glyph: string; disabled?: boolean; onPress: () => void;
}) {
  return <Pressable accessibilityRole="button" accessibilityLabel={label} accessibilityState={{ disabled }} disabled={disabled}
    style={({ pressed }) => [styles.cell, disabled && styles.disabled, pressed && styles.pressed]} onPress={onPress}>
    <Icon name={symbol} size={20} color={theme.ink} fallback={<Text style={styles.glyph}>{glyph}</Text>} />
  </Pressable>;
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  content: { padding: space.md, paddingBottom: space.lg * 2 },
  preview: { flexDirection: 'row', justifyContent: 'space-between', borderWidth: 1, borderColor: edge.line, borderRadius: radius.md, paddingVertical: space.xs },
  section: { fontSize: 13, fontWeight: '600', color: theme.muted, marginTop: space.lg, marginBottom: space.xs },
  row: { flexDirection: 'row', alignItems: 'center', minHeight: 52, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: edge.line },
  cell: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  text: { flex: 1, paddingLeft: space.xs },
  name: { fontSize: 16, color: theme.ink },
  detail: { fontSize: 13, color: theme.muted, lineHeight: 18 },
  glyph: { fontSize: 22, color: theme.ink },
  disabled: { opacity: 0.2 },
  pressed: { opacity: 0.5 },
  reset: { marginTop: space.lg, borderWidth: 1, borderColor: edge.line, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center' },
});
