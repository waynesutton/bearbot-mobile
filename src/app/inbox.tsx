// Inbox: your threads, live from the Mac's mirror. Threads that need you come first.
// In the bot view, the screen is a grid or list of projects instead, and each one opens its own threads.
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Keyboard, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions, type GestureResponderEvent } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useQuery } from 'convex/react';
import { phoneProjects, phoneThreads } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { useUiStyle } from '../lib/ui-style';
import { homeGroups } from '../lib/home-groups';
import { useProjectStars } from '../lib/project-stars';
import { useProjectMenu } from '../components/ProjectMenu';
import { anchorOf, useMenu } from '../components/GlassMenu';
import { PendingStarts } from '../components/PendingStarts';
import { PendingStars } from '../components/PendingStars';
import { HomeShortcuts, type HomeView } from '../components/HomeShortcuts';
import { BotGrid } from '../components/BotGrid';
import { ThreadList } from '../components/ThreadList';
import { SearchResults } from '../components/SearchResults';
import { EASE_OUT, haptic } from '../lib/motion';
import { Icon } from '../components/Icon';
import { PressableScale } from '../components/PressableScale';
import { edge, theme, useEdge, space } from '../lib/theme';
import { useAccent } from '../lib/use-accent';

export default function InboxScreen() {
  const { style } = useUiStyle();
  return <Home key={style} />;
}

function Home() {
  const accent = useAccent();
  const session = usePairedSession();
  const { style, projectList } = useUiStyle();
  const [selected, select] = useState<HomeView>();
  const view = selected ?? (style === 'bot' ? 'Projects' : 'Inbox');
  const { stars } = useProjectStars();
  const projectMenu = useProjectMenu();
  const menu = useMenu();
  const insets = useSafeAreaInsets();

  // Search starts as a round button at the bottom left and opens into a bar to type in.
  const window = useWindowDimensions();
  const [searching, setSearching] = useState(false);
  const [text, setText] = useState('');
  const input = useRef<ComponentRef<typeof TextInput>>(null);
  // How much of the screen the keyboard covers, so the bar rides on top of it.
  const [keyboard, setKeyboard] = useState(0);
  useEffect(() => {
    const show = Keyboard.addListener('keyboardWillShow', (e) => setKeyboard(e.endCoordinates.height));
    const hide = Keyboard.addListener('keyboardWillHide', () => setKeyboard(0));
    return () => {
      show.remove();
      hide.remove();
    };
  }, []);

  function openSearch() {
    haptic.select();
    setSearching(true);
    // The field is in the tree already, so it can take the keyboard on the same tap.
    input.current?.focus();
  }

  function closeSearch() {
    setSearching(false);
    setText('');
    input.current?.blur();
  }

  // New items made while looking at Stars are starred once they exist.
  function create(e: GestureResponderEvent) {
    const star = view === 'Stars' ? '1' : '0';
    haptic.select();
    menu({
      anchor: anchorOf(e),
      // Above the button: glass over solid black only smudges it.
      beside: true,
      title: star === '1' ? 'New items go into Stars.' : undefined,
      groups: [[
        { label: 'New thread', icon: 'square.and.pencil', onPress: () => router.push({ pathname: '/new-thread', params: { star } }) },
        { label: 'New project', icon: 'folder.badge.plus', onPress: () => router.push({ pathname: '/new-thread', params: { star, newProject: '1' } }) },
      ]],
    });
  }

  const rest = Math.max(insets.bottom, space.md);
  // Open, the bar runs up to the round close button, which takes Create's place.
  const barWidth = !searching ? FAB : window.width - space.md * 2 - FAB - space.sm;

  const threads = useQuery(phoneThreads, {
    token: session.token,
    view: 'inbox',
  });
  const sleeping = useQuery(phoneThreads, { token: session.token, view: 'hibernating' });
  const archived = useQuery(phoneThreads, view === 'Archive' ? { token: session.token, view: 'den' } : 'skip');
  const projects = useQuery(phoneProjects, { token: session.token });

  const groups = homeGroups(projects ?? [], [...threads ?? [], ...sleeping ?? []], stars);
  const starred = groups.Starred.flatMap(item => 'project' in item ? [item.project] : []);
  const visible = view === 'Archive' ? archived : view === 'Hibernating' ? sleeping :
    view === 'Running' || view === 'Stars' ? threads && sleeping && projects &&
      (view === 'Running' ? groups.Running : groups.Starred).flatMap(item => 'thread' in item ? [item.thread] : []) : threads;
  const bottomSpace = rest + FAB + space.md;
  return (
    <View style={styles.wrap}>
      <PendingStars threads={[...threads ?? [], ...sleeping ?? []]} />
      <View style={{ height: insets.top + space.xs }} />
      <HomeShortcuts view={view} select={select} />
      {(view === 'Inbox' || view === 'Projects' || view === 'Stars') && <PendingStarts />}
      {view === 'Projects' ? (
        <BotGrid list={projectList} projects={projects} threads={threads} bottomSpace={bottomSpace} />
      ) : (
        <ThreadList key={view} threads={visible} bottomSpace={bottomSpace}
          empty={view === 'Stars' ? (starred.length ? '' : 'Star a project or thread from its menu, or tap + to start one.') :
            view === 'Inbox' ? 'Your inbox is empty.' : view === 'Archive' ? 'No archived threads.' :
            view === 'Running' ? 'No threads are running.' : 'No hibernating threads.'}
          header={view === 'Stars' && starred.length ? <View style={styles.projects}>
            <Text style={styles.label}>Projects</Text>
            {starred.map(({ id, runnerId, title }) => (
              <PressableScale key={runnerId + ':' + id} accessibilityRole="button" style={styles.project}
                onLongPress={(e) => projectMenu({ id, runnerId, title }, anchorOf(e), true)}
                onPress={() => router.push({ pathname: '/project', params: { id, runnerId, title } })}>
                <Icon name="folder" color={theme.ink} size={20} fallback={<Text style={{ color: theme.ink }}>★</Text>} />
                <Text numberOfLines={1} style={styles.name}>{title}</Text>
              </PressableScale>
            ))}
            {!!visible?.length && <Text style={styles.label}>Threads</Text>}
          </View> : undefined} />
      )}
      {searching ? <SearchResults token={session.token} text={text} topInset={insets.top} bottomSpace={(keyboard || rest) + FAB + space.lg} /> : null}
      {/* Search sits under the thumb at the bottom left. A tap opens it into a bar. */}
      <Animated.View
        style={[
          styles.search,
          {
            width: barWidth,
            bottom: keyboard ? keyboard + space.sm : rest,
            transitionProperty: ['width', 'bottom'],
            transitionDuration: 220,
            transitionTimingFunction: EASE_OUT,
          },
        ]}
      >
        <Pressable accessibilityRole="search" accessibilityLabel="Search threads and projects" hitSlop={8} style={styles.searchIcon} onPress={searching ? () => input.current?.focus() : openSearch}>
          <Icon name="magnifyingglass" size={18} color={theme.ink} fallback={<MagnifierGlyph />} />
        </Pressable>
        <TextInput
          ref={input}
          style={styles.searchInput}
          value={text}
          onChangeText={setText}
          placeholder="Search"
          placeholderTextColor={theme.muted}
          autoCorrect={false}
          autoCapitalize="none"
          returnKeyType="search"
          // Closed, the field is there but out of reach, under the round button's edge.
          pointerEvents={searching ? 'auto' : 'none'}
          accessibilityElementsHidden={!searching}
        />
      </Animated.View>
      {/* Open, a round button closes the search. Closed, Create sits there. */}
      {searching ? (
        <PressableScale accessibilityRole="button" accessibilityLabel="Close search" style={[styles.searchClose, { bottom: keyboard ? keyboard + space.sm : rest }]} onPress={closeSearch}>
          <Text style={styles.searchCloseText}>✕</Text>
        </PressableScale>
      ) : (
        <PressableScale accessibilityRole="button" accessibilityLabel="Create" style={[styles.fab, { bottom: Math.max(insets.bottom, space.md), backgroundColor: accent.fill }]} onPress={create}>
          <Icon name="plus" size={24} color={accent.ink} fallback={<Text style={[styles.plus, { color: accent.ink }]}>+</Text>} />
        </PressableScale>
      )}
    </View>
  );
}

// A magnifying glass, drawn, for builds without the iPhone's system icons.
function MagnifierGlyph() {
  const { ink } = useEdge();
  return (
    <View style={styles.magnifier}>
      <View style={[styles.magnifierRing, { borderColor: ink }]} />
      <View style={styles.magnifierHandle} />
    </View>
  );
}

// The round Create button.
const FAB = 52;


const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: space.md,
    width: FAB,
    height: FAB,
    borderRadius: FAB / 2,
    alignItems: 'center',
    justifyContent: 'center',
    // Lifts it off the list behind it.
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  plus: { fontSize: 30, lineHeight: 32, fontWeight: '300' },
  wrap: { flex: 1, backgroundColor: theme.bg },
  search: {
    position: 'absolute',
    left: space.md,
    height: FAB,
    borderRadius: FAB / 2,
    flexDirection: 'row',
    alignItems: 'center',
    // Clips the field while the bar is a round button.
    overflow: 'hidden',
    backgroundColor: theme.raised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: edge.line,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  searchIcon: {
    width: FAB,
    height: FAB,
    alignItems: 'center',
    justifyContent: 'center',
  },
  searchInput: {
    flex: 1,
    height: FAB,
    fontSize: 17,
    color: theme.ink,
    paddingRight: space.md,
  },
  searchClose: {
    position: 'absolute',
    right: space.md,
    width: FAB,
    height: FAB,
    borderRadius: FAB / 2,
    alignItems: 'center',
    justifyContent: 'center',
    backgroundColor: theme.raised,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: edge.line,
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  searchCloseText: { fontSize: 18, color: theme.ink },
  magnifier: { width: 18, height: 18 },
  magnifierRing: {
    width: 13,
    height: 13,
    borderRadius: 6.5,
    borderWidth: 2,
  },
  magnifierHandle: {
    position: 'absolute',
    right: 1,
    bottom: 2,
    width: 7,
    height: 2,
    borderRadius: 1,
    backgroundColor: theme.ink,
    transform: [{ rotate: '45deg' }],
  },
  projects: { paddingHorizontal: space.md },
  label: { color: theme.muted, fontSize: 14, marginVertical: space.sm },
  project: { minHeight: 52, flexDirection: 'row', alignItems: 'center', gap: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: edge.line },
  name: { flex: 1, color: theme.ink, fontSize: 17, fontWeight: '600' },
});
