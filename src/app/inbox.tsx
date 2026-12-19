// Inbox: your threads, live from the Mac's mirror. Threads that need you come first.
// In the bot view, the screen is a grid of projects instead, and each one opens its own threads.
import { StyleSheet, Text, View } from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { router } from 'expo-router';
import { useQuery } from 'convex/react';
import { phoneProjects, phoneThreads } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { useUiStyle } from '../lib/ui-style';
import { BotGrid } from '../components/BotGrid';
import { ThreadList } from '../components/ThreadList';
import { Icon } from '../components/Icon';
import { PressableScale } from '../components/PressableScale';
import { theme, radius, space } from '../lib/theme';

export default function InboxScreen() {
  const session = usePairedSession();
  const { style } = useUiStyle();
  const bot = style === 'bot';
  const insets = useSafeAreaInsets();

  const threads = useQuery(phoneThreads, { token: session.token, view: 'inbox' });
  // Projects are only asked for in the bot view, so the classic list makes no extra calls.
  const projects = useQuery(phoneProjects, bot ? { token: session.token } : 'skip');

  return (
    <View style={styles.wrap}>
      {/* The inbox draws its own top bar: the name on the left, no line under it.
          The system one centers and bolds the title. */}
      <View style={[styles.header, { paddingTop: insets.top + space.xs }]}>
        <Text style={styles.headerTitle} accessibilityRole="header">
          Bearbot
        </Text>
        <View style={styles.headerButtons}>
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
      {bot ? (
        <BotGrid projects={projects} threads={threads} bottomSpace={FAB + space.lg * 2} />
      ) : (
        <ThreadList threads={threads} bottomSpace={FAB + space.lg * 2} empty="No threads yet. Tap the new thread button at the top to start one." />
      )}
      {/* Settings sits under the thumb. Runners live inside it. */}
      <PressableScale
        accessibilityRole="button"
        accessibilityLabel="Settings"
        style={[styles.fab, { bottom: Math.max(insets.bottom, space.md) }]}
        onPress={() => router.push('/settings')}
      >
        <Icon name="gearshape.fill" size={22} color={theme.inverseInk} fallback={<SlidersGlyph />} />
      </PressableScale>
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
  sliderLine: { height: 2, borderRadius: 1, backgroundColor: theme.inverseInk, justifyContent: 'center' },
  sliderKnob: { position: 'absolute', width: 7, height: 7, borderRadius: 3.5, backgroundColor: theme.inverseInk },
  wrap: { flex: 1, backgroundColor: theme.bg },
  header: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', paddingHorizontal: space.md, paddingBottom: space.sm },
  headerButtons: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  tasks: { height: 34, paddingHorizontal: space.sm + 4, borderRadius: radius.pill, backgroundColor: theme.surface, justifyContent: 'center' },
  tasksText: { fontSize: 14, fontWeight: '600', color: theme.ink },
  headerTitle: { fontSize: 22, fontWeight: '400', color: theme.ink, letterSpacing: -0.3 },
  newThread: { width: 34, height: 34, borderRadius: 17, backgroundColor: theme.inverse, alignItems: 'center', justifyContent: 'center' },
  newThreadText: { color: theme.inverseInk, fontSize: 20, lineHeight: 22, fontWeight: '500' },
});
