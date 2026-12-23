// A thread row you can swipe: left to archive, right to hibernate. An archived
// one only swipes left, to restore it. The row
// follows the finger exactly, and on release it finishes on distance or on a
// flick, or springs back. Built on React Native's own touch handling, so it
// needs nothing the phone's build doesn't already have.
import { useEffect, useRef, useState, type ReactNode } from 'react';
import { ActionSheetIOS, Alert, Animated, PanResponder, StyleSheet, Text, View, useWindowDimensions } from 'react-native';
import { useMutation } from 'convex/react';
import { phoneUpdateThread, type ThreadChange, type ThreadRow } from '../lib/api';
import { hibernateChoices } from '../lib/thread-menu';
import { haptic } from '../lib/motion';
import { theme, space } from '../lib/theme';
import { useAccent } from '../lib/use-accent';

// Past this share of the row's width, letting go finishes the swipe.
const COMMIT = 0.4;
// Or a flick this fast, in points per millisecond.
const FLICK = 0.5;

export function SwipeRow({ thread, token, children }: { thread: ThreadRow; token: string; children: ReactNode }) {
  const accent = useAccent();
  const { width } = useWindowDimensions();
  const update = useMutation(phoneUpdateThread);
  const [x] = useState(() => new Animated.Value(0));
  // Whether the finger is past the line, so the tick fires once each way.
  const past = useRef(false);
  const asleep = Boolean(thread.snoozedUntil || thread.snoozedUntilRestart);
  const archived = Boolean(thread.archivedAt);

  // The handlers are made once, so they read what changes through a ref.
  const live = useRef({ width, thread, asleep, archived });
  useEffect(() => {
    live.current = { width, thread, asleep, archived };
  });

  // A list that shows archived threads keeps the row, so bring it back from off the edge.
  useEffect(() => {
    if (archived) Animated.spring(x, { toValue: 0, bounciness: 0, speed: 20, useNativeDriver: true }).start();
  }, [archived, x]);

  function back(velocity = 0) {
    Animated.spring(x, { toValue: 0, velocity, bounciness: 0, speed: 20, useNativeDriver: true }).start();
  }

  function change(c: ThreadChange, failed: string) {
    return update({ token, threadId: live.current.thread.threadId, change: c }).catch((e) => {
      haptic.error();
      back();
      Alert.alert(failed, e instanceof Error ? e.message : undefined);
    });
  }

  function archive(velocity: number) {
    haptic.success();
    if (live.current.archived) {
      back(velocity);
      change({ unarchive: true }, 'Could not restore the thread');
      return;
    }
    // Off the left edge, carrying the speed of the swipe. The list drops the row when the Mac has archived it.
    Animated.spring(x, { toValue: -live.current.width, velocity, bounciness: 0, speed: 18, useNativeDriver: true }).start();
    change({ archive: true }, 'Could not archive the thread');
  }

  function hibernate(velocity: number) {
    back(velocity);
    if (live.current.asleep) {
      haptic.success();
      change({ wake: true }, 'Could not wake the thread');
      return;
    }
    const picks = hibernateChoices(new Date());
    ActionSheetIOS.showActionSheetWithOptions(
      { title: live.current.thread.title || 'Hibernate this thread', options: [...picks.map((p) => p.label), 'Cancel'], cancelButtonIndex: picks.length },
      (i) => {
        const pick = picks[i];
        if (!pick) return;
        haptic.success();
        change({ snooze: { until: pick.until } }, 'Could not hibernate the thread');
      },
    );
  }

  // The handlers read the refs later, on a touch, never while rendering.
  // eslint-disable-next-line react-hooks/refs
  const [pan] = useState(() =>
    PanResponder.create({
      // Only a sideways drag is a swipe. A tap opens the thread and an up or down drag scrolls the list.
      onMoveShouldSetPanResponder: (_e, g) => Math.abs(g.dx) > 10 && Math.abs(g.dx) > Math.abs(g.dy) * 1.5,
      onPanResponderTerminationRequest: () => false,
      onPanResponderGrant: () => {
        past.current = false;
        x.stopAnimation();
      },
      onPanResponderMove: (_e, g) => {
        const dx = live.current.archived ? Math.min(0, g.dx) : g.dx;
        x.setValue(dx);
        const now = Math.abs(dx) > live.current.width * COMMIT;
        if (now !== past.current) {
          past.current = now;
          haptic.select();
        }
      },
      onPanResponderRelease: (_e, g) => {
        const far = Math.abs(g.dx) > live.current.width * COMMIT;
        // A flick counts only in the direction the row was already going.
        const flick = Math.abs(g.vx) > FLICK && Math.sign(g.vx) === Math.sign(g.dx);
        if ((!far && !flick) || (live.current.archived && g.dx > 0)) return back(g.vx);
        if (g.dx < 0) archive(g.vx);
        else hibernate(g.vx);
      },
      onPanResponderTerminate: () => back(),
    }),
  );

  // Each label shows only while its side is uncovered.
  const [leftShown] = useState(() => x.interpolate({ inputRange: [0, 24], outputRange: [0, 1], extrapolate: 'clamp' }));
  const [rightShown] = useState(() => x.interpolate({ inputRange: [-24, 0], outputRange: [1, 0], extrapolate: 'clamp' }));

  return (
    <View
      accessibilityActions={[
        { name: 'archive', label: archived ? 'Restore' : 'Archive' },
        ...(archived ? [] : [{ name: 'hibernate', label: asleep ? 'Wake' : 'Hibernate' }]),
      ]}
      onAccessibilityAction={(e) => (e.nativeEvent.actionName === 'archive' ? archive(0) : hibernate(0))}
    >
      <Animated.View style={[styles.under, styles.hibernate, { opacity: leftShown }]}>
        <Text style={styles.hibernateText}>{asleep ? 'Wake' : 'Hibernate'}</Text>
      </Animated.View>
      <Animated.View style={[styles.under, styles.archive, { backgroundColor: accent.fill, opacity: rightShown }]}>
        <Text style={[styles.archiveText, { color: accent.ink }]}>{archived ? 'Restore' : 'Archive'}</Text>
      </Animated.View>
      <Animated.View style={[styles.row, { transform: [{ translateX: x }] }]} {...pan.panHandlers}>
        {children}
      </Animated.View>
    </View>
  );
}

const styles = StyleSheet.create({
  under: { ...StyleSheet.absoluteFill, justifyContent: 'center', paddingHorizontal: space.lg },
  hibernate: { backgroundColor: theme.surface, alignItems: 'flex-start' },
  hibernateText: { fontSize: 15, fontWeight: '600', color: theme.ink },
  archive: { alignItems: 'flex-end' },
  archiveText: { fontSize: 15, fontWeight: '600' },
  // The row needs its own background so the labels don't show through it.
  row: { backgroundColor: theme.bg },
});
