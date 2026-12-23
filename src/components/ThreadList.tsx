// A list of threads: the ones that need you first, then the most recent.
// Shared by the inbox and a project's screen.
import { type ReactElement } from 'react';
import { StyleSheet, Text, View } from 'react-native';
import Animated, { LinearTransition } from 'react-native-reanimated';
import type { ThreadRow } from '../lib/api';
import { EASE_IN_OUT_FN } from '../lib/motion';
import { titleHas } from '../lib/find';
import { sortThreads } from '../lib/project-threads';
import { theme, space } from '../lib/theme';
import { ThreadItem, THREAD_GUTTER } from './ThreadItem';
import { SwipeRow } from './SwipeRow';

const rowMove = LinearTransition.duration(220).easing(EASE_IN_OUT_FN);

// bottomSpace leaves room under the last row for a button that floats over the list,
// and topSpace above the first for a top bar the list scrolls under.
// find is what the list was searched for, so a thread found by its words opens at them.
// swipeToken turns on swipe left to archive (or restore) and swipe right to hibernate.
export function ThreadList({ threads, empty, header, bottomSpace = 0, topSpace = 0, swipeToken, find }: { threads: ThreadRow[] | undefined; empty: string; header?: ReactElement; bottomSpace?: number; topSpace?: number; swipeToken?: string; find?: string }) {
  if (threads === undefined) return <Text style={styles.empty}>Loading threads</Text>;
  const sorted = sortThreads(threads);
  // Found by its title, it opens as usual: the words may not be in it.
  const wordsFor = (t: ThreadRow) => (find && !titleHas(t, find) ? find : undefined);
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
      keyboardShouldPersistTaps="handled"
      renderItem={({ item }) =>
        swipeToken ? (
          <SwipeRow thread={item} token={swipeToken}>
            <ThreadItem thread={item} find={wordsFor(item)} />
          </SwipeRow>
        ) : (
          <ThreadItem thread={item} find={wordsFor(item)} />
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
