// Tasks: every task from Threadbear's Tasks, as a list or a board. Tap one to
// edit it, tick it to finish it, or hold it to move it to another column.
import { useState } from 'react';
import { ActionSheetIOS, ScrollView, SectionList, StyleSheet, Text, useWindowDimensions, View } from 'react-native';
import { Stack, router } from 'expo-router';
import { useMutation } from 'convex/react';
import { tasksUpdate, type Task, type TaskColumn } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { useTasks } from '../lib/use-tasks';
import { groupTasks, orderedColumns, TASKS_API } from '../lib/tasks';
import { haptic } from '../lib/motion';
import { PressableScale } from '../components/PressableScale';
import { TaskRow } from '../components/TaskRow';
import { theme, radius, space } from '../lib/theme';

type View_ = 'list' | 'board';

export default function TasksScreen() {
  const session = usePairedSession();
  const supported = session.apiVersion >= TASKS_API;
  const { tasks, prefs, more } = useTasks(session.token, supported);
  const update = useMutation(tasksUpdate);
  // Starts on the view saved in Threadbear, until you switch here.
  const [picked, setPicked] = useState<View_ | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [today] = useState(() => new Date());
  const { width } = useWindowDimensions();

  const view: View_ = picked ?? prefs?.defaultView ?? 'list';

  function change(id: string, patch: { status?: Task['status']; columnId?: string }) {
    setError(null);
    update({ auth: { token: session.token }, id, ...patch }).catch((e) => {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not change the task.');
    });
  }

  function toggle(task: Task) {
    haptic.select();
    change(task.id, { status: task.status === 'done' ? 'todo' : 'done' });
  }

  // Hold a task to move it: the phone's own menu lists the columns.
  function move(task: Task, columns: TaskColumn[]) {
    const names = columns.map((c) => c.name);
    ActionSheetIOS.showActionSheetWithOptions({ title: task.title, message: 'Move to', options: [...names, 'Cancel'], cancelButtonIndex: names.length }, (i) => {
      const column = columns[i];
      if (column && column.id !== (task.columnId ?? task.status)) {
        haptic.select();
        change(task.id, { columnId: column.id });
      }
    });
  }

  const open = (task: Task) => router.push({ pathname: '/task', params: { id: task.id } });
  const add = (columnId?: string) => router.push({ pathname: '/task', params: columnId ? { columnId } : {} });

  const header = (
    <Stack.Screen
      options={{
        headerRight: () => (
          <PressableScale accessibilityRole="button" accessibilityLabel="New task" hitSlop={12} onPress={() => add()}>
            <View style={styles.newTask}>
              <Text style={styles.newTaskText}>+</Text>
            </View>
          </PressableScale>
        ),
      }}
    />
  );

  if (!supported) {
    return (
      <View style={styles.wrap}>
        <Text style={styles.empty}>Tasks need a newer Threadbear backend. Update Threadbear on your Mac, then pair again.</Text>
      </View>
    );
  }

  const columns = orderedColumns(prefs, view);
  const groups = tasks && prefs ? groupTasks(tasks, columns) : undefined;
  const columnWidth = Math.min(width * 0.8, 340);

  return (
    <View style={styles.wrap}>
      {header}
      <View style={styles.tabs} accessibilityRole="tablist">
        {(['list', 'board'] as const).map((v) => {
          const on = view === v;
          return (
            <PressableScale
              key={v}
              accessibilityRole="tab"
              accessibilityState={{ selected: on }}
              style={[styles.tab, on && styles.tabOn]}
              onPress={() => {
                if (!on) haptic.select();
                setPicked(v);
              }}
            >
              <Text style={[styles.tabText, on && styles.tabTextOn]}>{v === 'list' ? 'List' : 'Board'}</Text>
            </PressableScale>
          );
        })}
      </View>
      {error ? <Text style={styles.error}>{error}</Text> : null}
      {more ? <Text style={styles.note}>Showing the first 1,000 tasks.</Text> : null}

      {groups === undefined ? (
        <Text style={styles.empty}>Loading tasks</Text>
      ) : view === 'list' ? (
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
                <PressableScale accessibilityRole="button" accessibilityLabel={`New task in ${g.column.name}`} hitSlop={10} style={styles.columnAdd} onPress={() => add(g.column.id)}>
                  <Text style={styles.columnAddText}>+</Text>
                </PressableScale>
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
  note: { color: theme.muted, fontSize: 13, paddingHorizontal: space.md, paddingBottom: space.xs },
  newTask: { width: 28, height: 28, borderRadius: 14, backgroundColor: theme.inverse, alignItems: 'center', justifyContent: 'center' },
  newTaskText: { color: theme.inverseInk, fontSize: 20, lineHeight: 22, fontWeight: '500' },
  // The List and Board switch: two small tabs in one capsule.
  tabs: { flexDirection: 'row', alignSelf: 'flex-start', margin: space.md, marginBottom: space.sm, padding: 3, borderRadius: radius.pill, backgroundColor: theme.surface },
  tab: { paddingHorizontal: space.md, paddingVertical: 7, borderRadius: radius.pill },
  tabOn: { backgroundColor: theme.inverse },
  tabText: { fontSize: 14, fontWeight: '600', color: theme.ink },
  tabTextOn: { color: theme.inverseInk },
  listContent: { paddingBottom: space.lg * 2 },
  section: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingTop: space.md, paddingBottom: space.xs },
  sectionName: { fontSize: 13, fontWeight: '600', color: theme.muted },
  sectionCount: { fontSize: 13, color: theme.muted, fontVariant: ['tabular-nums'] },
  board: { paddingHorizontal: space.md, paddingBottom: space.md, gap: space.sm },
  column: { backgroundColor: theme.surface, borderRadius: radius.lg, paddingTop: space.sm, overflow: 'hidden' },
  columnHead: { flexDirection: 'row', alignItems: 'center', gap: space.sm, paddingHorizontal: space.md, paddingBottom: space.sm },
  columnAdd: { marginLeft: 'auto', width: 26, height: 26, borderRadius: 13, backgroundColor: theme.bg, alignItems: 'center', justifyContent: 'center' },
  columnAddText: { color: theme.ink, fontSize: 18, lineHeight: 20 },
  columnBody: { paddingHorizontal: space.sm, paddingBottom: space.md, gap: space.xs + 2 },
  columnEmpty: { color: theme.muted, fontSize: 14, textAlign: 'center', paddingVertical: space.lg },
});
