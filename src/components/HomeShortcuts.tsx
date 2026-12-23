import { Alert, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { theme, space } from '../lib/theme';
import { haptic } from '../lib/motion';
import { useUiStyle } from '../lib/ui-style';
import { hiddenIcons, type HeaderId } from '../lib/header-icons';
import { HEADER_ICONS, HeaderIcon } from './HeaderIcon';
import { Icon } from './Icon';
import { PressableScale } from './PressableScale';

// The header icons that switch the home view. The rest open a screen or the menu.
const views = {
  inbox: 'Inbox', stars: 'Stars', running: 'Running', projects: 'Projects', hibernating: 'Hibernating', archive: 'Archive',
} as const;
export type HomeView = typeof views[keyof typeof views];
const isView = (id: HeaderId): id is keyof typeof views => id in views;

export function HomeShortcuts({ view, select }: { view: HomeView; select: (next: HomeView) => void }) {
  const { style, header, projectList, setProjectList } = useUiStyle();
  function go(next: HomeView) {
    haptic.select();
    select(next);
  }
  function open(id: HeaderId) {
    if (isView(id)) go(views[id]);
    else if (id === 'home') go(style === 'bot' ? 'Projects' : 'Inbox');
    else if (id === 'menu') more();
    else router.push(`/${id}`);
  }
  // Whatever is not in the header is here, so nothing goes out of reach.
  // Home needs no entry: Inbox and Projects are always in one or the other.
  function more() {
    Alert.alert('More', undefined, [
      ...hiddenIcons(header).filter(id => id !== 'home').map(id => ({ text: HEADER_ICONS[id].label, onPress: () => open(id) })),
      { text: 'Cancel', style: 'cancel' },
    ]);
  }
  return <>
    <View style={styles.row}>
      {header.map(id => {
        const tab = isView(id);
        const active = tab && view === views[id];
        return <PressableScale key={id} accessibilityRole={tab ? 'tab' : 'button'} accessibilityState={tab ? { selected: active } : undefined}
          accessibilityLabel={id === 'menu' ? 'More views and settings' : HEADER_ICONS[id].label} style={styles.button} onPress={() => open(id)}>
          <HeaderIcon id={id} color={tab && !active ? theme.muted : theme.ink} />
          {active && <View style={styles.mark} />}
        </PressableScale>;
      })}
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
  mark: { position: 'absolute', bottom: 0, width: 17, height: 3, borderRadius: 2, backgroundColor: theme.inverse },
  heading: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingLeft: space.md, paddingRight: space.sm, minHeight: 36 },
  title: { fontSize: 14, fontWeight: '400', color: theme.ink },
  toggle: { width: 44, height: 36, justifyContent: 'center', alignItems: 'center' },
  smallGlyph: { fontSize: 19, color: theme.ink },
});
