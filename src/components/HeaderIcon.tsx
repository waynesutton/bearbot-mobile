// The home header's icons: each one's name and picture. Shared by the header
// itself and the Settings screen that arranges it, so the two always match.
import type { ComponentProps } from 'react';
import { Image, StyleSheet, Text, View, type ColorValue } from 'react-native';
import type { HeaderId } from '../lib/header-icons';
import { edge, theme, useEdge } from '../lib/theme';
import { Icon } from './Icon';

type Symbol = ComponentProps<typeof Icon>['name'];

// glyph is the plain text stand-in for builds without the iPhone's system icons.
export const HEADER_ICONS: Record<HeaderId, { label: string; symbol?: Symbol; glyph?: string }> = {
  home: { label: 'Home' },
  inbox: { label: 'Inbox', symbol: 'tray' },
  stars: { label: 'Stars', symbol: 'star', glyph: '☆' },
  running: { label: 'Running', symbol: 'play' },
  tasks: { label: 'Tasks', symbol: 'checklist', glyph: '✓' },
  menu: { label: 'Menu', symbol: 'line.3.horizontal', glyph: '≡' },
  projects: { label: 'Projects', symbol: 'square.grid.2x2', glyph: '⊞' },
  hibernating: { label: 'Hibernating', symbol: 'moon', glyph: '☾' },
  archive: { label: 'Archive', symbol: 'archivebox' },
  prints: { label: 'Prints and files', symbol: 'doc.text', glyph: '¶' },
  settings: { label: 'Settings', symbol: 'gearshape', glyph: '⊙' },
};

export function HeaderIcon({ id, color }: { id: HeaderId; color: ColorValue }) {
  const { symbol, glyph } = HEADER_ICONS[id];
  // The bear is home: the view the app opens on.
  if (!symbol) return <Image source={require('../../assets/icon.png')} style={styles.logo} />;
  return <Icon name={symbol} size={22} color={color}
    fallback={glyph ? <Text style={{ fontSize: 25, color }}>{glyph}</Text> : <Drawn id={id} faint={color === theme.muted} />} />;
}

// Shapes with no plain text character that iOS won't swap for an emoji.
function Drawn({ id, faint }: { id: HeaderId; faint: boolean }) {
  const { ink } = useEdge();
  const color = faint ? edge.ring : ink;
  if (id === 'running') {
    return <View style={{ width: 0, height: 0, marginLeft: 4, borderTopWidth: 9, borderBottomWidth: 9, borderLeftWidth: 15,
      borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: color }} />;
  }
  const inbox = id === 'inbox';
  return <View style={{ width: 21, height: 16, borderWidth: 2, borderRadius: 3, borderColor: color, alignItems: 'center' }}>
    <View style={{ width: 7, height: 2, backgroundColor: color, marginTop: inbox ? 7 : 4 }} />
    <View style={{ position: 'absolute', width: 21, height: 2, backgroundColor: color, top: inbox ? 5 : 1 }} />
  </View>;
}

const styles = StyleSheet.create({
  logo: { width: 30, height: 30, borderRadius: 8 },
});
