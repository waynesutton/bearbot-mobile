// One task: add a new one, or edit, move or delete one you have.
import { useState } from 'react';
import { ActivityIndicator, Alert, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMutation } from 'convex/react';
import { tasksCreate, tasksRemove, tasksUpdate, type Task, type TaskColumn, type TaskPriority } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { useTasks } from '../lib/use-tasks';
import { addDays, columnOf, dueLabel, newTaskId, orderedColumns, ymd } from '../lib/tasks';
import { haptic } from '../lib/motion';
import { PressableScale } from '../components/PressableScale';
import { theme, radius, space } from '../lib/theme';

export default function TaskScreen() {
  const session = usePairedSession();
  const params = useLocalSearchParams<{ id?: string; columnId?: string }>();
  const id = params.id ? String(params.id) : undefined;
  const { tasks, prefs } = useTasks(session.token, true);

  if (tasks === undefined || prefs === undefined) {
    return (
      <View style={styles.wrap}>
        <Stack.Screen options={{ title: id ? 'Task' : 'New task' }} />
        <Text style={styles.empty}>Loading</Text>
      </View>
    );
  }
  const task = id ? tasks.find((t) => t.id === id) : undefined;
  if (id && !task) {
    return (
      <View style={styles.wrap}>
        <Stack.Screen options={{ title: 'Task' }} />
        <Text style={styles.empty}>This task was deleted.</Text>
      </View>
    );
  }
  const columns = orderedColumns(prefs, 'board');
  // The form reads the task once, when it opens, so a change made elsewhere doesn't wipe what you're typing.
  return <TaskForm key={id ?? 'new'} token={session.token} task={task} columns={columns} startColumn={params.columnId ? String(params.columnId) : undefined} />;
}

const PRIORITIES: { value: TaskPriority | null; label: string }[] = [
  { value: null, label: 'None' },
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

function TaskForm({ token, task, columns, startColumn }: { token: string; task?: Task; columns: TaskColumn[]; startColumn?: string }) {
  const create = useMutation(tasksCreate);
  const update = useMutation(tasksUpdate);
  const remove = useMutation(tasksRemove);
  const auth = { token };

  // A new task lands where Threadbear puts new ones (the column with the id "todo"), unless a column's + was tapped.
  const fallbackColumn = columns.find((c) => c.id === 'todo')?.id ?? columns.find((c) => c.status === 'todo')?.id ?? columns[0]?.id;
  const [title, setTitle] = useState(task?.title ?? '');
  const [notes, setNotes] = useState(task?.notes ?? '');
  const [columnId, setColumnId] = useState<string | undefined>(task ? columnOf(task) : (startColumn ?? fallbackColumn));
  const [priority, setPriority] = useState<TaskPriority | null>(task?.priority ?? null);
  const [dueDate, setDueDate] = useState<string | null>(task?.dueDate ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [today] = useState(() => new Date());
  // Made once, so a retry after a dropped reply can't add the task twice.
  const [newId] = useState(newTaskId);

  const canSave = Boolean(title.trim()) && !saving;

  async function onSave() {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      if (task) {
        // Only what changed goes up, so an edit made on the Mac meanwhile isn't overwritten.
        const patch = {
          ...(title.trim() !== task.title ? { title: title.trim() } : {}),
          ...(notes !== task.notes ? { notes } : {}),
          ...(columnId && columnId !== columnOf(task) ? { columnId } : {}),
          ...(priority !== (task.priority ?? null) ? { priority } : {}),
          ...(dueDate !== (task.dueDate ?? null) ? { dueDate } : {}),
        };
        if (Object.keys(patch).length) await update({ auth, id: task.id, ...patch });
      } else {
        await create({ auth, id: newId, title: title.trim(), notes, ...(columnId ? { columnId } : {}), ...(priority ? { priority } : {}), ...(dueDate ? { dueDate } : {}) });
      }
      haptic.success();
      router.back();
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not save the task. Try again.');
      setSaving(false);
    }
  }

  function confirmDelete() {
    if (!task) return;
    Alert.alert('Delete this task?', 'You can bring it back from Tasks in Threadbear on your Mac.', [
      { text: 'Cancel', style: 'cancel' },
      {
        text: 'Delete',
        style: 'destructive',
        onPress: () => {
          remove({ auth, id: task.id })
            .then(() => router.back())
            .catch((e) => {
              haptic.error();
              setError(e instanceof Error ? e.message : 'Could not delete the task.');
            });
        },
      },
    ]);
  }

  const dueChoices: { label: string; value: string | null }[] = [
    { label: 'None', value: null },
    { label: 'Today', value: ymd(today) },
    { label: 'Tomorrow', value: ymd(addDays(today, 1)) },
    { label: 'In a week', value: ymd(addDays(today, 7)) },
  ];
  // A date set elsewhere that isn't one of the quick picks keeps its own chip.
  if (dueDate && !dueChoices.some((c) => c.value === dueDate)) dueChoices.splice(1, 0, { label: dueLabel(dueDate, today).text, value: dueDate });

  return (
    <View style={styles.wrap}>
      <Stack.Screen
        options={{
          title: task ? 'Task' : 'New task',
          headerRight: () => (
            <PressableScale accessibilityRole="button" style={[styles.save, !canSave && styles.disabled]} disabled={!canSave} onPress={onSave}>
              {saving ? <ActivityIndicator color={theme.inverseInk} /> : <Text style={styles.saveText}>{task ? 'Save' : 'Add'}</Text>}
            </PressableScale>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive">
        <View style={styles.card}>
          <TextInput style={styles.title} value={title} onChangeText={setTitle} placeholder="What needs doing?" placeholderTextColor={theme.muted} multiline autoFocus={!task} editable={!saving} />
          <View style={styles.rule} />
          <TextInput style={styles.notes} value={notes} onChangeText={setNotes} placeholder="Notes" placeholderTextColor={theme.muted} multiline editable={!saving} />
        </View>

        <Chips label="Column" options={columns.map((c) => ({ label: c.name, value: c.id }))} value={columnId} onPick={setColumnId} />
        <Chips label="Due" options={dueChoices} value={dueDate} onPick={setDueDate} />
        <Chips label="Priority" options={PRIORITIES} value={priority} onPick={setPriority} />

        {error ? <Text style={styles.error}>{error}</Text> : null}

        {task ? (
          <PressableScale accessibilityRole="button" style={styles.delete} onPress={confirmDelete}>
            <Text style={styles.deleteText}>Delete task</Text>
          </PressableScale>
        ) : null}
      </ScrollView>
    </View>
  );
}

// One row of small tabs that scrolls sideways, with the picked one in black.
function Chips<T extends string | null | undefined>({ label, options, value, onPick }: { label: string; options: { label: string; value: T }[]; value: T; onPick: (value: T) => void }) {
  return (
    <View style={styles.group}>
      <Text style={styles.label}>{label}</Text>
      <ScrollView horizontal showsHorizontalScrollIndicator={false} keyboardShouldPersistTaps="handled" style={styles.chips} contentContainerStyle={styles.chipsContent}>
        {options.map((o) => {
          const on = o.value === value;
          return (
            <PressableScale
              key={String(o.value)}
              accessibilityRole="radio"
              accessibilityState={{ checked: on }}
              style={[styles.chip, on && styles.chipOn]}
              onPress={() => {
                if (!on) haptic.select();
                onPick(o.value);
              }}
            >
              <Text style={[styles.chipText, on && styles.chipTextOn]}>{o.label}</Text>
            </PressableScale>
          );
        })}
      </ScrollView>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  content: { padding: space.md, gap: space.md, paddingBottom: space.lg * 2 },
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15 },
  card: { backgroundColor: theme.surface, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm },
  title: { fontSize: 18, lineHeight: 24, fontWeight: '600', color: theme.ink, paddingVertical: space.sm },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: theme.line },
  notes: { minHeight: 96, fontSize: 16, lineHeight: 22, color: theme.ink, paddingVertical: space.sm, textAlignVertical: 'top' },
  group: { gap: space.xs + 2 },
  label: { fontSize: 13, fontWeight: '600', color: theme.muted, marginLeft: space.xs },
  // The row bleeds to the screen edges so chips scroll under them.
  chips: { flexGrow: 0, marginHorizontal: -space.md },
  chipsContent: { paddingHorizontal: space.md, gap: space.xs + 2 },
  chip: { backgroundColor: theme.surface, borderRadius: radius.pill, paddingHorizontal: space.sm + 4, paddingVertical: 9 },
  chipOn: { backgroundColor: theme.inverse },
  chipText: { fontSize: 14, fontWeight: '600', color: theme.ink },
  chipTextOn: { color: theme.inverseInk },
  error: { color: theme.danger, fontSize: 14, marginLeft: space.xs },
  save: { minWidth: 60, height: 32, paddingHorizontal: space.sm + 4, borderRadius: radius.pill, backgroundColor: theme.inverse, alignItems: 'center', justifyContent: 'center' },
  saveText: { color: theme.inverseInk, fontSize: 15, fontWeight: '600' },
  disabled: { opacity: 0.4 },
  delete: { marginTop: space.sm, borderWidth: 1, borderColor: theme.danger, borderRadius: radius.pill, paddingVertical: 13, alignItems: 'center' },
  deleteText: { color: theme.danger, fontSize: 15, fontWeight: '600' },
});
