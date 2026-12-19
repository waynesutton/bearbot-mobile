// A list of threads: the ones that need you first, then the most recent.
// Shared by the inbox and a project's screen.
import { type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import type { ThreadRow } from '../lib/api';
import { EASE_IN_OUT_FN } from '../lib/motion';
import { theme, space } from '../lib/theme';
import { ThreadItem, THREAD_GUTTER } from './ThreadItem';
import { SwipeRow } from './SwipeRow';

const rowMove = LinearTransition.duration(220).easing(EASE_IN_OUT_FN);

export function sortThreads(threads: ThreadRow[]): ThreadRow[] {
  return [...threads].sort((a, b) => {
    if (a.needsYou !== b.needsYou) return a.needsYou ? -1 : 1;
    return b.lastActivityMs - a.lastActivityMs;
  });
}

// bottomSpace leaves room under the last row for a button that floats over the list,
// and topSpace above the first for a top bar the list scrolls under.
// swipeToken turns on swipe left to archive and swipe right to hibernate.
export function ThreadList({ threads, empty, header, bottomSpace = 0, topSpace = 0, swipeToken }: { threads: ThreadRow[] | undefined; empty: string; header?: ReactElement; bottomSpace?: number; topSpace?: number; swipeToken?: string }) {
  if (threads === undefined) return <Text style={styles.empty}>Loading threads</Text>;
  const sorted = sortThreads(threads);
  return (
    <Animated.FlatList
      data={sorted}
      keyExtractor={(t) => t.threadId}
      // A thread that moves (it needs you now, or just got a reply) slides
      // to its new place instead of jumping, so you can follow it.
      itemLayoutAnimation={rowMove}
      ListHeaderComponent={header}
      contentContainerStyle={sorted.length || header ? { paddingTop: topSpace, paddingBottom: bottomSpace } : styles.emptyWrap}
      ListEmptyComponent={<Text style={styles.empty}>{empty}</Text>}
      renderItem={({ item }) =>
        swipeToken ? (
          <SwipeRow thread={item} token={swipeToken}>
            <ThreadItem thread={item} />
          </SwipeRow>
        ) : (
          <ThreadItem thread={item} />
        )
      }
      ItemSeparatorComponent={Separator}
    />
  );
}

function Separator() {
  return <View style={styles.separator} />;
}

const styles = StyleSheet.create({
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15 },
  emptyWrap: { flexGrow: 1, justifyContent: 'center' },
  separator: { height: StyleSheet.hairlineWidth, backgroundColor: theme.line, marginLeft: space.sm + THREAD_GUTTER + space.xs },
});
