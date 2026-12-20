import { Alert, Image, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { theme, space } from '../lib/theme';
import { haptic } from '../lib/motion';
import { useUiStyle } from '../lib/ui-style';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

// The two views that stay on the row. The rest open from the menu.
const tabs = [['Inbox', 'tray'], ['Stars', 'star']] as const;
const menuViews = ['Projects', 'Hibernating', 'Archive', 'Running'] as const;
export type HomeView = typeof tabs[number][0] | typeof menuViews[number];

function fallback(view: HomeView, color: string) {
  if (view === 'Archive' || view === 'Inbox') {
    return <View style={{ width: 21, height: 16, borderWidth: 2, borderRadius: 3, borderColor: color, alignItems: 'center' }}>
      <View style={{ width: 7, height: 2, backgroundColor: color, marginTop: view === 'Inbox' ? 7 : 4 }} />
      <View style={{ position: 'absolute', width: 21, height: 2, backgroundColor: color, top: view === 'Inbox' ? 5 : 1 }} />
    </View>;
  }
  return <Text style={{ fontSize: 25, color }}>{view === 'Stars' ? '☆' : '☾'}</Text>;
}

export function HomeShortcuts({ view, select }: { view: HomeView; select: (next: HomeView) => void }) {
  const { style, projectList, setProjectList } = useUiStyle();
  function go(next: HomeView) {
    haptic.select();
    select(next);
  }
  function create() {
    const star = view === 'Stars' ? '1' : '0';
    Alert.alert('Create', star === '1' ? 'New items go into Stars.' : undefined, [
      { text: 'New thread', onPress: () => router.push({ pathname: '/new-thread', params: { star } }) },
      { text: 'New project', onPress: () => router.push({ pathname: '/new-thread', params: { star, newProject: '1' } }) },
      { text: 'Cancel', style: 'cancel' },
    ]);
  }
  function more() {
    Alert.alert('More', undefined, [
      ...menuViews.map(name => ({ text: name, onPress: () => go(name) })),
      { text: 'Cancel', style: 'cancel' },
    ]);
  }
  return <>
    <View style={styles.row}>
      {/* The bear is home: the view the app opens on. */}
      <PressableScale accessibilityRole="button" accessibilityLabel="Home" style={styles.button}
        onPress={() => go(style === 'bot' ? 'Projects' : 'Inbox')}>
        <Image source={require('../../assets/icon.png')} style={styles.logo} />
      </PressableScale>
      {tabs.map(([name, symbol]) => {
        const active = view === name;
        const color = active ? theme.ink : theme.muted;
        return <PressableScale key={name} accessibilityRole="tab" accessibilityState={{ selected: active }}
          accessibilityLabel={name} style={styles.button} onPress={() => go(name)}>
          <Icon name={symbol} size={22} color={color} fallback={fallback(name, color)} />
          {active && <View style={styles.mark} />}
        </PressableScale>;
      })}
      <PressableScale accessibilityRole="button" accessibilityLabel="Create" style={styles.button} onPress={create}>
        <Icon name="plus" size={22} color={theme.ink} fallback={<Text style={styles.glyph}>+</Text>} />
      </PressableScale>
      <PressableScale accessibilityRole="button" accessibilityLabel="Tasks" style={styles.button} onPress={() => router.push('/tasks')}>
        <Icon name="checklist" size={22} color={theme.ink} fallback={<Text style={styles.glyph}>✓</Text>} />
      </PressableScale>
      <PressableScale accessibilityRole="button" accessibilityLabel="More views" style={styles.button} onPress={more}>
        <Icon name="line.3.horizontal" size={22} color={theme.ink} fallback={<Text style={styles.glyph}>≡</Text>} />
      </PressableScale>
    </View>
    <View style={styles.heading}>
      <Text accessibilityRole="header" style={styles.title}>{view}</Text>
      {view === 'Projects' && <PressableScale accessibilityRole="button" accessibilityLabel={projectList ? 'Show project grid' : 'Show project list'}
        style={styles.toggle} onPress={() => { haptic.select(); setProjectList(!projectList); }}>
        <Icon name={projectList ? 'square.grid.2x2' : 'list.bullet'} size={18} color={theme.ink}
          fallback={<Text style={styles.smallGlyph}>{projectList ? '⊞' : '☷'}</Text>} />
      </PressableScale>}
    </View>
  </>;
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: space.md },
  button: { width: 44, height: 48, justifyContent: 'center', alignItems: 'center' },
  logo: { width: 30, height: 30, borderRadius: 8 },
  mark: { position: 'absolute', bottom: 0, width: 17, height: 3, borderRadius: 2, backgroundColor: theme.ink },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: space.md, paddingRight: space.sm, minHeight: 36 },
  title: { fontSize: 14, fontWeight: '400', color: theme.ink },
  toggle: { width: 44, height: 36, justifyContent: 'center', alignItems: 'center' },
  smallGlyph: { fontSize: 19, color: theme.ink },
  glyph: { fontSize: 25, color: theme.ink },
});
