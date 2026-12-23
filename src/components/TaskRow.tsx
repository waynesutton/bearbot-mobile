// One task: a round tick box, its title, and a line with its due date and priority.
// Used as a row in the list and as a card on the board.
import { StyleSheet, Text, View } from 'react-native';
import type { Task } from '../lib/api';
import { dueLabel } from '../lib/tasks';
import { edge, theme, radius, space } from '../lib/theme';
import { useAccent } from '../lib/use-accent';
import { PressableScale } from './PressableScale';
import { Icon } from './Icon';

const PRIORITY: Record<string, string> = { urgent: 'Urgent', high: 'High', low: 'Low' };
// Done and dropped both read as finished: struck through, with the box filled.
export const isClosed = (task: Pick<Task, 'state'>) => task.state === 'done' || task.state === 'dropped';

export function TaskRow({
  task,
  card,
  today,
  onOpen,
  onToggle,
  onLongPress,
}: {
  task: Task;
  // Drawn as a filled card (board) instead of a flat row (list).
  card?: boolean;
  today: Date;
  onOpen: () => void;
  onToggle: () => void;
  onLongPress?: () => void;
}) {
  const accent = useAccent();
  const done = isClosed(task);
  const due = task.due ? dueLabel(task.due, today) : null;
  const priority = task.priority ? PRIORITY[task.priority] : undefined;
  const meta = [task.type === 'question' ? 'Question' : null, task.parentId ? 'Sub-task' : null, priority, ...(task.tags ?? []).slice(0, 2).map((t) => `#${t}`)].filter(Boolean);

  return (
    <PressableScale accessibilityRole="button" accessibilityLabel={task.title} style={[styles.row, card && styles.card]} onPress={onOpen} onLongPress={onLongPress}>
      <PressableScale
        accessibilityRole="checkbox"
        accessibilityState={{ checked: done }}
        accessibilityLabel={done ? 'Reopen task' : 'Mark done'}
        hitSlop={10}
        style={[styles.tick, done && styles.tickOn, done && { backgroundColor: accent.fill }]}
        onPress={onToggle}
      >
        {done ? <Icon name="checkmark" size={11} color={accent.ink} fallback={<Text style={[styles.tickMark, { color: accent.ink }]}>✓</Text>} /> : null}
      </PressableScale>
      <View style={styles.body}>
        <Text style={[styles.title, done && styles.titleDone]} numberOfLines={card ? 4 : 2}>
          {task.title}
        </Text>
        {due || meta.length ? (
          <Text style={styles.meta} numberOfLines={1}>
            {due ? <Text style={due.late && !done ? styles.late : undefined}>{due.late && !done ? `Overdue, ${due.text}` : `Due ${due.text}`}</Text> : null}
            {due && meta.length ? '  ·  ' : ''}
            {meta.join('  ·  ')}
          </Text>
        ) : null}
      </View>
    </PressableScale>
  );
}

const styles = StyleSheet.create({
  row: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, paddingHorizontal: space.md, paddingVertical: 12 },
  card: { backgroundColor: theme.raised, borderRadius: radius.md, paddingHorizontal: space.sm + 2 },
  tick: { width: 22, height: 22, borderRadius: 11, borderWidth: 1.5, borderColor: edge.ring, alignItems: 'center', justifyContent: 'center' },
  tickOn: { borderColor: 'transparent' },
  tickMark: { fontSize: 12, lineHeight: 14, fontWeight: '700' },
  body: { flex: 1, gap: 3 },
  title: { fontSize: 16, lineHeight: 22, color: theme.ink },
  titleDone: { color: theme.muted, textDecorationLine: 'line-through' },
  meta: { fontSize: 13, color: theme.muted },
  late: { color: theme.danger, fontWeight: '600' },
});
