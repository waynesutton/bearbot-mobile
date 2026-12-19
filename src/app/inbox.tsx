// Inbox: your threads, live from the Mac's mirror. Threads that need you come first.
// In the bot view, the screen is a grid or list of projects instead, and each one opens its own threads.
import { useEffect, useRef, useState, type ComponentRef } from 'react';
import { Image, Keyboard, Pressable, StyleSheet, Text, TextInput, View, useWindowDimensions } from 'react-native';
import Animated from 'react-native-reanimated';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useQuery } from 'convex/react';
import { phoneProjects, phoneThreads } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { useUiStyle } from '../lib/ui-style';
import { HomeShortcuts } from '../components/HomeShortcuts';
import { BotGrid } from '../components/BotGrid';
import { ThreadList } from '../components/ThreadList';
import { SearchResults } from '../components/SearchResults';
import { EASE_OUT, haptic } from '../lib/motion';
import { Icon } from '../components/Icon';
import { PressableScale } from '../components/PressableScale';
import { theme, radius, space } from '../lib/theme';

export default function InboxScreen() {
  const session = usePairedSession();
  const { style, projectList, setProjectList } = useUiStyle();
  const bot = style === 'bot';
  const insets = useSafeAreaInsets();
  // Room for the top bar the lists scroll under.
  const top = insets.top + space.xs + (bot ? 44 : LOGO) + space.sm;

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

  const rest = Math.max(insets.bottom, space.md);
  // Open, the bar runs up to the round close button, which takes Settings' place.
  const barWidth = !searching ? FAB : window.width - space.md * 2 - FAB - space.sm;

  const threads = useQuery(phoneThreads, {
    token: session.token,
    view: 'inbox',
  });
  const sleeping = useQuery(phoneThreads, { token: session.token, view: 'hibernating' });
  const archived = useQuery(phoneThreads, { token: session.token, view: 'den' });
  const projects = useQuery(phoneProjects, { token: session.token });

  return (
    <View style={styles.wrap}>
      {/* The lists run the full height and scroll under the top bar. */}
      <View style={{ height: top, flexShrink: 0 }} />
      <HomeShortcuts projects={projects ?? []} threads={[...(threads ?? []), ...(sleeping ?? []), ...(archived ?? [])]} />
      {bot ? (
        <BotGrid list={projectList} projects={projects} threads={threads} topSpace={0} bottomSpace={FAB + space.lg * 2} />
      ) : (
        <ThreadList threads={threads} topSpace={0} bottomSpace={FAB + space.lg * 2} empty="No threads yet. Tap the new thread button at the top to start one." />
      )}
      {/* The top bar has no background: the app's icon on the left, the buttons on the right. */}
      {searching ? null : (
        <View style={[styles.header, { paddingTop: insets.top + space.xs }]} pointerEvents="box-none">
          <View style={styles.logoShadow} accessible accessibilityRole="header" accessibilityLabel="Bearbot">
            <Image source={require('../../assets/icon.png')} style={styles.logo} />
          </View>
          <View style={styles.headerButtons}>
            {bot && (
              <PressableScale
                accessibilityRole="button"
                accessibilityLabel={projectList ? 'Show project grid' : 'Show project list'}
                style={styles.layoutButton}
                onPress={() => {
                  haptic.select();
                  setProjectList(!projectList);
                }}
              >
                <Icon
                  name={projectList ? 'square.grid.2x2' : 'list.bullet'}
                  size={22}
                  color={theme.ink}
                  fallback={<Text style={{ color: theme.ink, fontSize: 24 }}>{projectList ? '⊞' : '☰'}</Text>}
                />
              </PressableScale>
            )}
            <PressableScale accessibilityRole="button" style={styles.tasks} onPress={() => router.push('/tasks')}>
              <Text style={styles.tasksText}>Tasks</Text>
            </PressableScale>
            <PressableScale accessibilityRole="button" accessibilityLabel="New thread" hitSlop={12} onPress={() => router.push('/new-thread')}>
              <Icon
                name="square.and.pencil"
                size={24}
                color={theme.ink}
                fallback={
                  <View style={styles.newThread}>
                    <Text style={styles.newThreadText}>+</Text>
                  </View>
                }
              />
            </PressableScale>
          </View>
        </View>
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
      {/* Open, a round button closes the search. Closed, Settings sits there. */}
      {searching ? (
        <PressableScale accessibilityRole="button" accessibilityLabel="Close search" style={[styles.searchClose, { bottom: keyboard ? keyboard + space.sm : rest }]} onPress={closeSearch}>
          <Text style={styles.searchCloseText}>✕</Text>
        </PressableScale>
      ) : (
        <PressableScale accessibilityRole="button" accessibilityLabel="Settings" style={[styles.fab, { bottom: Math.max(insets.bottom, space.md) }]} onPress={() => router.push('/settings')}>
          <Icon name="gearshape.fill" size={22} color={theme.inverseInk} fallback={<SlidersGlyph />} />
        </PressableScale>
      )}
    </View>
  );
}

// A magnifying glass, drawn, for builds without the iPhone's system icons.
function MagnifierGlyph() {
  return (
    <View style={styles.magnifier}>
      <View style={styles.magnifierRing} />
      <View style={styles.magnifierHandle} />
    </View>
  );
}

// Two sliders, drawn, for builds without the iPhone's system icons.
function SlidersGlyph() {
  return (
    <View style={styles.sliders}>
      <View style={styles.sliderLine}>
        <View style={[styles.sliderKnob, { left: 3 }]} />
      </View>
      <View style={styles.sliderLine}>
        <View style={[styles.sliderKnob, { right: 3 }]} />
      </View>
    </View>
  );
}

// The round Settings button.
const FAB = 52;
// The app icon in the top bar.
const LOGO = 36;

const styles = StyleSheet.create({
  fab: {
    position: 'absolute',
    right: space.md,
    width: FAB,
    height: FAB,
    borderRadius: FAB / 2,
    backgroundColor: theme.inverse,
    alignItems: 'center',
    justifyContent: 'center',
    // Lifts it off the list behind it.
    shadowColor: '#000',
    shadowOpacity: 0.18,
    shadowRadius: 10,
    shadowOffset: { width: 0, height: 4 },
  },
  sliders: { width: 20, gap: 7 },
  sliderLine: {
    height: 2,
    borderRadius: 1,
    backgroundColor: theme.inverseInk,
    justifyContent: 'center',
  },
  sliderKnob: {
    position: 'absolute',
    width: 7,
    height: 7,
    borderRadius: 3.5,
    backgroundColor: theme.inverseInk,
  },
  wrap: { flex: 1, backgroundColor: theme.bg },
  header: {
    position: 'absolute',
    top: 0,
    left: 0,
    right: 0,
    flexDirection: 'row',
    alignItems: 'center',
    justifyContent: 'space-between',
    paddingHorizontal: space.md,
    paddingBottom: space.sm,
  },
  // The shadow is on a wrapper, so the icon's rounded corners can clip the picture.
  logoShadow: {
    width: LOGO,
    height: LOGO,
    borderRadius: LOGO * 0.24,
    backgroundColor: theme.bg,
    shadowColor: '#000',
    shadowOpacity: 0.14,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  logo: { width: LOGO, height: LOGO, borderRadius: LOGO * 0.24 },
  search: {
    position: 'absolute',
    left: space.md,
    height: FAB,
    borderRadius: FAB / 2,
    flexDirection: 'row',
    alignItems: 'center',
    // Clips the field while the bar is a round button.
    overflow: 'hidden',
    backgroundColor: theme.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.line,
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
    backgroundColor: theme.bg,
    borderWidth: StyleSheet.hairlineWidth,
    borderColor: theme.line,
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
    borderColor: theme.ink,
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
  layoutButton: { width: 44, height: 44, alignItems: 'center', justifyContent: 'center' },
  headerButtons: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  // The buttons float over the list, so each has its own backing and a light shadow.
  tasks: {
    height: 34,
    paddingHorizontal: space.sm + 4,
    borderRadius: radius.pill,
    backgroundColor: theme.bg,
    justifyContent: 'center',
    shadowColor: '#000',
    shadowOpacity: 0.12,
    shadowRadius: 6,
    shadowOffset: { width: 0, height: 2 },
  },
  tasksText: { fontSize: 14, fontWeight: '600', color: theme.ink },
  newThread: {
    width: 34,
    height: 34,
    borderRadius: 17,
    backgroundColor: theme.inverse,
    alignItems: 'center',
    justifyContent: 'center',
  },
  newThreadText: {
    color: theme.inverseInk,
    fontSize: 20,
    lineHeight: 22,
    fontWeight: '500',
  },
});
