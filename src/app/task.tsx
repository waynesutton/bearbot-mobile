// One task: add a new one, or edit one's words, column, due date and priority.
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMutation } from 'convex/react';
import { phoneCreateTask, tasksWebUpdate, type RunnerRow, type Task, type TaskColumn } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { useTasks } from '../lib/use-tasks';
import { addDays, boardColumns, columnOf, dueLabel, placeIn, ymd } from '../lib/tasks';
import { haptic } from '../lib/motion';
import { PressableScale } from '../components/PressableScale';
import { theme, radius, space } from '../lib/theme';
import { useAccent } from '../lib/use-accent';

export default function TaskScreen() {
  const session = usePairedSession();
  const params = useLocalSearchParams<{ id?: string }>();
  const id = params.id ? String(params.id) : undefined;
  const { available, runner, tasks, board } = useTasks(session.token);

  if (!available) return <Note title="Task" text="Tasks is off on your Macs. Turn it on in Threadbear on your Mac." />;
  if (!runner || tasks === undefined || board === undefined) return <Note title={id ? 'Task' : 'New task'} text="Loading" />;
  if (!id) return <NewTask token={session.token} runner={runner} />;

  const task = tasks.find((t) => t.id === id);
  if (!task) return <Note title="Task" text="This task is gone, or was closed more than 30 days ago." />;
  // Keyed by id only: a newer rev from the Mac must not reset the form mid-edit.
  return <TaskDetail key={task.id} token={session.token} runner={runner} task={task} columns={boardColumns(board)} />;
}

function Note({ title, text }: { title: string; text: string }) {
  return (
    <View style={styles.wrap}>
      <Stack.Screen options={{ title }} />
      <Text style={styles.empty}>{text}</Text>
    </View>
  );
}

function NewTask({ token, runner }: { token: string; runner: RunnerRow }) {
  const accent = useAccent();
  const create = useMutation(phoneCreateTask);
  const [title, setTitle] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const canSave = Boolean(title.trim()) && !saving;

  async function onAdd() {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      await create({ token, runnerId: runner.runnerId, projectId: 'unfiled', projectIds: [], tags: [], title: title.trim() });
      haptic.success();
      router.back();
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not add the task. Try again.');
      setSaving(false);
    }
  }

  return (
    <View style={styles.wrap}>
      <Stack.Screen options={{ title: 'New task' }} />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive">
        <View style={styles.card}>
          <TextInput
            style={styles.titleInput}
            value={title}
            onChangeText={setTitle}
            placeholder="What needs doing?"
            placeholderTextColor={theme.muted}
            multiline
            autoFocus
            editable={!saving}
            // Return adds the task, like a to-do app, instead of a new line.
            submitBehavior="blurAndSubmit"
            returnKeyType="done"
            onSubmitEditing={onAdd}
          />
          <View style={styles.cardFooter}>
            <Text style={styles.hint}>Goes to Backlog on {runner.name}</Text>
            <PressableScale accessibilityRole="button" style={[styles.primary, { backgroundColor: accent.fill }, !canSave && styles.disabled]} disabled={!canSave} onPress={onAdd}>
              {saving ? <ActivityIndicator color={accent.ink} /> : <Text style={[styles.primaryText, { color: accent.ink }]}>Add task</Text>}
            </PressableScale>
          </View>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>
    </View>
  );
}

const PRIORITIES: { label: string; value: Task['priority'] | null }[] = [
  { label: 'None', value: null },
  { label: 'Low', value: 'low' },
  { label: 'Medium', value: 'medium' },
  { label: 'High', value: 'high' },
  { label: 'Urgent', value: 'urgent' },
];

// The form reads the task once, when it opens, so a change made on the Mac
// doesn't wipe what you're typing. Saving sends only what you changed.
function TaskDetail({ token, runner, task, columns }: { token: string; runner: RunnerRow; task: Task; columns: TaskColumn[] }) {
  const accent = useAccent();
  const update = useMutation(tasksWebUpdate);
  const startColumn = columnOf(task, columns);
  const [title, setTitle] = useState(task.title);
  const [details, setDetails] = useState(task.details ?? '');
  const [columnId, setColumnId] = useState(startColumn);
  const [due, setDue] = useState<string | null>(task.due ?? null);
  const [priority, setPriority] = useState<Task['priority'] | null>(task.priority ?? null);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [today] = useState(() => new Date());

  const column = columns.find((c) => c.id === columnId);
  const patch = {
    ...(title.trim() && title.trim() !== task.title ? { title: title.trim() } : {}),
    ...(details.trim() !== (task.details ?? '') ? { details: details.trim() || null } : {}),
    ...(column && columnId !== startColumn ? placeIn(column) : {}),
    ...(due !== (task.due ?? null) ? { due } : {}),
    ...(priority !== (task.priority ?? null) ? { priority } : {}),
  };
  const changed = Object.keys(patch).length > 0;
  const canSave = changed && Boolean(title.trim()) && !saving;

  async function onSave() {
    if (!canSave) return;
    setSaving(true);
    setError(null);
    try {
      const saved = await update({ token, runnerId: runner.runnerId, taskId: task.id, rev: task.rev, ...patch });
      if (saved) {
        haptic.success();
        router.back();
        return;
      }
      // Null: it changed on the Mac while this was open. Sending again uses the newer version.
      haptic.error();
      setError('This task changed on your Mac while you were editing. Tap Save again to apply your changes on top.');
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not save the task. Try again.');
    }
    setSaving(false);
  }

  const dueChoices: { label: string; value: string | null }[] = [
    { label: 'None', value: null },
    { label: 'Today', value: ymd(today) },
    { label: 'Tomorrow', value: ymd(addDays(today, 1)) },
    { label: 'In a week', value: ymd(addDays(today, 7)) },
  ];
  // A date set on the Mac that isn't one of the quick picks keeps its own chip.
  if (due && !dueChoices.some((c) => c.value === due)) dueChoices.splice(1, 0, { label: dueLabel(due, today).text, value: due });

  return (
    <View style={styles.wrap}>
      <Stack.Screen
        options={{
          title: task.type === 'question' ? `Question #${task.number}` : `Task #${task.number}`,
          headerRight: () => (
            <PressableScale accessibilityRole="button" style={[styles.save, { backgroundColor: accent.fill }, !canSave && styles.disabled]} disabled={!canSave} onPress={onSave}>
              {saving ? <ActivityIndicator color={accent.ink} /> : <Text style={[styles.primaryText, { color: accent.ink }]}>Save</Text>}
            </PressableScale>
          ),
        }}
      />
      <ScrollView contentContainerStyle={styles.content} keyboardShouldPersistTaps="handled" automaticallyAdjustKeyboardInsets keyboardDismissMode="interactive">
        <View style={styles.editCard}>
          <TextInput style={styles.editTitle} value={title} onChangeText={setTitle} placeholder="Title" placeholderTextColor={theme.muted} multiline editable={!saving} />
          <View style={styles.rule} />
          <TextInput style={styles.editNotes} value={details} onChangeText={setDetails} placeholder="Notes" placeholderTextColor={theme.muted} multiline editable={!saving} />
        </View>

        <Chips label="Column" options={columns.map((c) => ({ label: c.name, value: c.id }))} value={columnId} onPick={setColumnId} />
        <Chips label="Due" options={dueChoices} value={due} onPick={setDue} />
        <Chips label="Priority" options={PRIORITIES} value={priority} onPick={setPriority} />

        {task.tags?.length ? <Text style={styles.hint}>{task.tags.map((t) => `#${t}`).join('  ')}</Text> : null}
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>
    </View>
  );
}

// One row of small tabs that scrolls sideways, with the picked one in black.
function Chips<T extends string | null | undefined>({ label, options, value, onPick }: { label: string; options: { label: string; value: T }[]; value: T; onPick: (value: T) => void }) {
  const accent = useAccent();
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
              style={[styles.chip, on && { backgroundColor: accent.fill }]}
              onPress={() => {
                if (!on) haptic.select();
                onPick(o.value);
              }}
            >
              <Text style={[styles.chipText, on && { color: accent.ink }]}>{o.label}</Text>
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
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15, lineHeight: 21 },
  card: { backgroundColor: theme.surface, borderRadius: radius.lg + 4, padding: 6 },
  titleInput: { minHeight: 96, maxHeight: 220, fontSize: 18, lineHeight: 24, color: theme.ink, paddingHorizontal: space.sm + 2, paddingTop: space.sm + 2, paddingBottom: space.sm, textAlignVertical: 'top' },
  cardFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, paddingLeft: space.sm + 2 },
  hint: { flexShrink: 1, fontSize: 13, lineHeight: 18, color: theme.muted },
  error: { color: theme.danger, fontSize: 14, marginLeft: space.xs },
  primary: { minWidth: 104, height: 40, paddingHorizontal: space.md, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  primaryText: { fontSize: 15, fontWeight: '600' },
  disabled: { opacity: 0.4 },
  editCard: { backgroundColor: theme.surface, borderRadius: radius.lg, paddingHorizontal: space.md, paddingVertical: space.sm },
  editTitle: { fontSize: 18, lineHeight: 24, fontWeight: '600', color: theme.ink, paddingVertical: space.sm },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: theme.line },
  editNotes: { minHeight: 96, fontSize: 16, lineHeight: 22, color: theme.ink, paddingVertical: space.sm, textAlignVertical: 'top' },
  group: { gap: space.xs + 2 },
  label: { fontSize: 13, fontWeight: '600', color: theme.muted, marginLeft: space.xs },
  // The row bleeds to the screen edges so chips scroll under them.
  chips: { flexGrow: 0, marginHorizontal: -space.md },
  chipsContent: { paddingHorizontal: space.md, gap: space.xs + 2 },
  chip: { backgroundColor: theme.surface, borderRadius: radius.pill, paddingHorizontal: space.sm + 4, paddingVertical: 9 },
  chipText: { fontSize: 14, fontWeight: '600', color: theme.ink },
  save: { minWidth: 64, height: 32, paddingHorizontal: space.sm + 4, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
});
