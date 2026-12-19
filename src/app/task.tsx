// One task: add a new one, or read one and tick it off. Changing a task's
// words or column isn't something the backend lets a phone do yet.
import { useState } from 'react';
import { ActivityIndicator, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Stack, router, useLocalSearchParams } from 'expo-router';
import { useMutation } from 'convex/react';
import { phoneCreateTask, phoneSetTaskState, type RunnerRow, type Task, type TaskColumn } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { useTasks } from '../lib/use-tasks';
import { boardColumns, columnOf, dueLabel } from '../lib/tasks';
import { haptic } from '../lib/motion';
import { PressableScale } from '../components/PressableScale';
import { Markdown } from '../components/Markdown';
import { isClosed } from '../components/TaskRow';
import { theme, radius, space } from '../lib/theme';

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
  return <TaskDetail token={session.token} runner={runner} task={task} columns={boardColumns(board)} />;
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
            <PressableScale accessibilityRole="button" style={[styles.primary, !canSave && styles.disabled]} disabled={!canSave} onPress={onAdd}>
              {saving ? <ActivityIndicator color={theme.inverseInk} /> : <Text style={styles.primaryText}>Add task</Text>}
            </PressableScale>
          </View>
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
      </ScrollView>
    </View>
  );
}

const PRIORITY: Record<string, string> = { urgent: 'Urgent', high: 'High', medium: 'Medium', low: 'Low' };

function TaskDetail({ token, runner, task, columns }: { token: string; runner: RunnerRow; task: Task; columns: TaskColumn[] }) {
  const setState = useMutation(phoneSetTaskState);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [today] = useState(() => new Date());
  const closed = isClosed(task);
  const column = columns.find((c) => c.id === columnOf(task, columns));
  const due = task.due ? dueLabel(task.due, today) : null;

  async function onToggle() {
    setSaving(true);
    setError(null);
    try {
      const done = await setState({ token, runnerId: runner.runnerId, taskId: task.id, rev: task.rev, state: closed ? 'todo' : 'done' });
      if (done) haptic.success();
      // Null: it changed on the Mac a moment ago. The screen already shows the newer task.
      else setError('This task just changed on your Mac. Check it and try again.');
    } catch (e) {
      haptic.error();
      setError(e instanceof Error ? e.message : 'Could not change the task.');
    } finally {
      setSaving(false);
    }
  }

  const facts: [string, string][] = [
    ['Column', column?.name ?? ''],
    ['Due', due ? (due.late && !closed ? `Overdue, ${due.text}` : due.text) : ''],
    ['Priority', task.priority ? PRIORITY[task.priority] : ''],
    ['Tags', (task.tags ?? []).map((t) => `#${t}`).join('  ')],
    ['Added by', task.by === 'you' ? 'You' : task.by === 'agent' ? 'An agent' : 'The librarian'],
  ];

  return (
    <View style={styles.wrap}>
      <Stack.Screen options={{ title: task.type === 'question' ? `Question #${task.number}` : `Task #${task.number}` }} />
      <ScrollView contentContainerStyle={styles.content}>
        <Text style={[styles.title, closed && styles.titleClosed]}>{task.title}</Text>
        {task.details ? (
          <View style={styles.card}>
            <View style={styles.details}>
              <Markdown text={task.details} />
            </View>
          </View>
        ) : null}
        <View style={styles.facts}>
          {facts
            .filter(([, value]) => value)
            .map(([label, value]) => (
              <View key={label} style={styles.fact}>
                <Text style={styles.factLabel}>{label}</Text>
                <Text style={styles.factValue} numberOfLines={1}>
                  {value}
                </Text>
              </View>
            ))}
        </View>
        {error ? <Text style={styles.error}>{error}</Text> : null}
        <PressableScale accessibilityRole="button" style={[closed ? styles.secondary : styles.primaryWide, saving && styles.disabled]} disabled={saving} onPress={onToggle}>
          {saving ? (
            <ActivityIndicator color={closed ? theme.ink : theme.inverseInk} />
          ) : (
            <Text style={closed ? styles.secondaryText : styles.primaryText}>{closed ? 'Reopen' : 'Mark done'}</Text>
          )}
        </PressableScale>
        <Text style={styles.hint}>To change the words, column or due date, use Tasks in Threadbear on your Mac.</Text>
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
  title: { fontSize: 22, lineHeight: 28, fontWeight: '600', color: theme.ink, letterSpacing: -0.3 },
  titleClosed: { color: theme.muted, textDecorationLine: 'line-through' },
  details: { padding: space.sm + 2 },
  facts: { borderTopWidth: StyleSheet.hairlineWidth, borderTopColor: theme.line },
  fact: { flexDirection: 'row', justifyContent: 'space-between', gap: space.md, paddingVertical: space.sm + 2, borderBottomWidth: StyleSheet.hairlineWidth, borderBottomColor: theme.line },
  factLabel: { fontSize: 15, color: theme.muted },
  factValue: { flexShrink: 1, fontSize: 15, color: theme.ink, textAlign: 'right' },
  error: { color: theme.danger, fontSize: 14, marginLeft: space.xs },
  primary: { minWidth: 104, height: 40, paddingHorizontal: space.md, borderRadius: radius.pill, backgroundColor: theme.inverse, alignItems: 'center', justifyContent: 'center' },
  primaryWide: { height: 48, borderRadius: radius.pill, backgroundColor: theme.inverse, alignItems: 'center', justifyContent: 'center' },
  primaryText: { color: theme.inverseInk, fontSize: 15, fontWeight: '600' },
  secondary: { height: 48, borderRadius: radius.pill, borderWidth: 1, borderColor: theme.ink, alignItems: 'center', justifyContent: 'center' },
  secondaryText: { color: theme.ink, fontSize: 15, fontWeight: '600' },
  disabled: { opacity: 0.4 },
});
