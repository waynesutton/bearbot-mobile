// Tasks: Threadbear's tasks from your Mac, as a list or a board. Tick one to
// finish it, tap it to edit it, hold it to move it, or add a new one.
import { useRef, useState } from 'react';
import { ActionSheetIOS, ScrollView, SectionList, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { useMutation } from 'convex/react';
import { phoneAllTasks, phoneSetTaskState, tasksWebUpdate, type Task, type TaskColumn } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { useTasks } from '../lib/use-tasks';
import { boardColumns, columnOf, groupTasks, listColumns, placeIn } from '../lib/tasks';
import { haptic } from '../lib/motion';
import { PressableScale } from '../components/PressableScale';
import { TaskRow, isClosed } from '../components/TaskRow';
import { theme, radius, space } from '../lib/theme';
import { useAccent } from '../lib/use-accent';

type Layout = 'list' | 'board';

export default function TasksScreen() {
  const accent = useAccent();
  const session = usePairedSession();
  const { available, runner, tasks, board } = useTasks(session.token);
  // Both show on the tap: the list changes at once and the backend's answer
  // replaces it, or puts it back if the change was refused.
  const setState = useMutation(phoneSetTaskState).withOptimisticUpdate((store, a) => {
    const q = { token: a.token, runnerId: a.runnerId };
    const list = store.getQuery(phoneAllTasks, q);
    if (list) store.setQuery(phoneAllTasks, q, list.map((t) => (t.id === a.taskId ? { ...t, state: a.state } : t)));
  });
  const update = useMutation(tasksWebUpdate).withOptimisticUpdate((store, a) => {
    const q = { token: a.token, runnerId: a.runnerId };
    const list = store.getQuery(phoneAllTasks, q);
    if (!list) return;
    store.setQuery(
      phoneAllTasks,
      q,
      list.map((t) => (t.id === a.taskId ? { ...t, ...(a.state ? { state: a.state } : {}), ...(a.list !== undefined ? { list: a.list ?? undefined } : {}) } : t)),
    );
  });
  // Each task's ticks go to the backend one after another, each with the
  // version the one before it made, so quick taps all count and the last wins.
  const ticks = useRef(new Map<string, Promise<number>>());
  // Starts on the view saved in Threadbear, until you switch here.
  const [picked, setPicked] = useState<Layout | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [today] = useState(() => new Date());
  const { width } = useWindowDimensions();

  const layout: Layout = picked ?? board?.defaultView ?? 'list';

  function toggle(task: Task) {
    if (!runner) return;
    haptic.select();
    setError(null);
    const state = isClosed(task) ? 'todo' : 'done';
    const args = { token: session.token, runnerId: runner.runnerId, taskId: task.id };
    const before = ticks.current.get(task.id) ?? Promise.resolve(task.rev);
    const sent = before.then(async (rev) => {
      const from = Math.max(rev, task.rev);
      // A null answer means the task changed on the Mac first. The live list already shows the newer one.
      const saved = await setState({ ...args, rev: from, state });
      return saved?.rev ?? from;
    });
    ticks.current.set(
      task.id,
      sent.catch((e) => {
        haptic.error();
        setError(e instanceof Error ? e.message : 'Could not change the task.');
        return task.rev;
      }),
    );
  }

  // Hold a task to move it: the phone's own menu lists the columns.
  function move(task: Task, columns: TaskColumn[]) {
    if (!runner) return;
    const from = columnOf(task, columns);
    const names = columns.map((c) => (c.id === from ? `${c.name} (here)` : c.name));
    haptic.select();
    ActionSheetIOS.showActionSheetWithOptions({ title: task.title, message: 'Move to', options: [...names, 'Cancel'], cancelButtonIndex: names.length }, (i) => {
      const column = columns[i];
      if (!column || column.id === from) return;
      setError(null);
      update({ token: session.token, runnerId: runner.runnerId, taskId: task.id, rev: task.rev, ...placeIn(column) })
        .then((saved) => {
          if (saved) haptic.success();
          else setError('That task just changed on your Mac. Try the move again.');
        })
        .catch((e) => {
          haptic.error();
          setError(e instanceof Error ? e.message : 'Could not move the task.');
        });
    });
  }

  const open = (task: Task) => router.push({ pathname: '/task', params: { id: task.id } });

  if (!available) {
    return (
      <View style={styles.wrap}>
        <Text style={styles.empty}>Tasks is off on your Macs. Turn it on in Threadbear on your Mac, and your tasks show here.</Text>
      </View>
    );
  }

  const columns = board ? (layout === 'board' ? boardColumns(board) : listColumns(board)) : [];
  const groups = tasks && board ? groupTasks(tasks, columns) : undefined;
  const columnWidth = Math.min(width * 0.8, 340);

  return (
    <View style={styles.wrap}>
      <Stack.Screen
        options={{
          headerRight: () => (
            <PressableScale accessibilityRole="button" accessibilityLabel="New task" hitSlop={12} onPress={() => router.push('/task')}>
              <View style={[styles.newTask, { backgroundColor: accent.fill }]}>
                <Text style={[styles.newTaskText, { color: accent.ink }]}>+</Text>
              </View>
            </PressableScale>
          ),
        }}
      />
      <View style={styles.tabs} accessibilityRole="tablist">
        {(['list', 'board'] as const).map((v) => {
          const on = layout === v;
          return (
            <PressableScale
              key={v}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.tab, on && { backgroundColor: accent.fill }]}
              onPress={() => {
                if (!on) haptic.select();
                setPicked(v);
              }}
            >
              <Text style={[styles.tabText, on && { color: accent.ink }]}>{v === 'list' ? 'List' : 'Board'}</Text>
            </PressableScale>
          );
        })}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}

      {groups === undefined ? (
        <Text style={styles.empty}>Loading tasks</Text>
      ) : layout === 'list' ? (
        <SectionList
          // Empty columns are left out of the list, so it stays short.
          sections={groups.filter((g) => g.tasks.length).map((g) => ({ column: g.column, data: g.tasks }))}
          keyExtractor={(t) => t.id}
          stickySectionHeadersEnabled={false}
          contentContainerStyle={tasks?.length ? styles.listContent : styles.emptyWrap}
          ListEmptyComponent={<Text style={styles.empty}>No tasks yet. Tap + to add one.</Text>}
          renderSectionHeader={({ section }) => (
            <View style={styles.section}>
              <Text style={styles.sectionName}>{section.column.name}</Text>
              <Text style={styles.sectionCount}>{section.data.length}</Text>
            </View>
          )}
          renderItem={({ item }) => <TaskRow task={item} today={today} onOpen={() => open(item)} onToggle={() => toggle(item)} onLongPress={() => move(item, columns)} />}
        />
      ) : (
        // One column at a time, with the next one peeking in. Swipe sideways to change column.
        <ScrollView horizontal showsHorizontalScrollIndicator={false} decelerationRate="fast" snapToInterval={columnWidth + space.sm} contentContainerStyle={styles.board}>
          {groups.map((g) => (
            <View key={g.column.id} style={[styles.column, { width: columnWidth }]}>
              <View style={styles.columnHead}>
                <Text style={styles.sectionName}>{g.column.name}</Text>
                <Text style={styles.sectionCount}>{g.tasks.length}</Text>
              </View>
              <ScrollView contentContainerStyle={styles.columnBody} showsVerticalScrollIndicator={false}>
                {g.tasks.length ? (
                  g.tasks.map((t) => <TaskRow key={t.id} card task={t} today={today} onOpen={() => open(t)} onToggle={() => toggle(t)} onLongPress={() => move(t, columns)} />)
                ) : (
                  <Text style={styles.columnEmpty}>Nothing here</Text>
                )}
              </ScrollView>
            </View>
          ))}
        </ScrollView>
      )}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15, lineHeight: 21 },
  emptyWrap: { flexGrow: 1, justifyContent: 'center' },
  error: { color: theme.danger, fontSize: 14, paddingHorizontal: space.md, paddingBottom: space.xs },
  newTask: { width: 28, height: 28, borderRadius: 14, alignItems: 'center', justifyContent: 'center' },
  newTaskText: { fontSize: 20, lineHeight: 22, fontWeight: '500' },
  // The List and Board switch: two small tabs in one capsule.
  tabs: { flexDirection: 'row', alignSelf: 'flex-start', margin: space.md, marginBottom: space.sm, padding: 3, borderRadius: radius.pill, backgroundColor: theme.surface },
  tab: { paddingHorizontal: space.md, paddingVertical: 7, borderRadius: radius.pill },
  tabText: { fontSize: 14, fontWeight: '600', color: theme.ink },
  listContent: { paddingBottom: space.lg * 2 },
  section: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.md, paddingBottom: space.xs },
  sectionName: { fontSize: 13, fontWeight: '600', color: theme.muted },
  sectionCount: { fontSize: 13, color: theme.muted, fontVariant: ['tabular-nums'] },
  board: { paddingHorizontal: space.md, paddingBottom: space.md, gap: space.sm },
  column: { backgroundColor: theme.surface, borderRadius: radius.lg, paddingTop: space.sm + 2, overflow: 'hidden' },
  columnHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm },
  columnBody: { paddingHorizontal: space.sm, paddingBottom: space.md, gap: space.xs + 2 },
  columnEmpty: { color: theme.muted, fontSize: 14, textAlign: 'center', paddingVertical: space.lg },
});
