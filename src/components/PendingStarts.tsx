import { useEffect, useMemo, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { useQueries, useQuery } from 'convex/react';
import { phoneCommand, phoneRunners, type CommandState, type RunnerRow } from '../lib/api';
import { useStoredKeys } from '../lib/project-stars';
import { startStatus } from '../lib/runners';
import { usePairedSession } from '../lib/session';
import { edge, space, theme } from '../lib/theme';
import { PressableScale } from './PressableScale';

type Receipt = { commandId: string; runnerId: string; name: string; preview: string };

// Convex owns delivery. These receipts only restore progress after leaving the composer.
export function PendingStarts() {
  const { pins, toggle } = useStoredKeys('pendingStarts');
  const { token } = usePairedSession();
  const runners = useQuery(phoneRunners, pins.length ? { token } : 'skip');
  if (!pins.length) return null;
  return (
    <ScrollView style={styles.list} contentContainerStyle={styles.rows}>
      {pins.map(key => (
        <Pending key={key} receipt={JSON.parse(key)} runners={runners} dismiss={() => toggle(key, false)} />
      ))}
    </ScrollView>
  );
}

function Pending({ receipt, runners, dismiss }: { receipt: Receipt; runners?: RunnerRow[]; dismiss: () => void }) {
  const { token } = usePairedSession();
  // useQueries re-renders whenever it is handed a new object, so keep this one stable.
  const watched = useMemo(() => ({
    command: { query: phoneCommand, args: { token, commandId: receipt.commandId } },
  }), [token, receipt.commandId]);
  const { command } = useQueries(watched) as { command?: CommandState | Error };
  const [now, setNow] = useState(Date.now);
  useEffect(() => {
    const timer = setInterval(() => setNow(Date.now()), 15_000);
    return () => clearInterval(timer);
  }, []);
  const done = !(command instanceof Error) && command?.state === 'done';
  useEffect(() => {
    if (done) dismiss();
  }, [done, dismiss]);
  if (done) return null;
  const error = command instanceof Error ? 'Status unavailable. Check your inbox.' :
    command?.state === 'failed' ? command.note || 'Could not start thread.' : null;
  const runner = runners?.find(r => r.runnerId === receipt.runnerId);
  const status = startStatus(runner, now, !(command instanceof Error) && command?.state === 'taken');
  return (
    <View style={styles.row}>
      <Text style={styles.title} numberOfLines={1}>{receipt.preview}</Text>
      <Text style={styles.detail}>{receipt.name} · {error ?? (status === 'Offline' ? 'Offline. Saved until it reconnects.' : status)}</Text>
      {error && <PressableScale accessibilityRole="button" onPress={dismiss}>
        <Text style={styles.dismiss}>Dismiss</Text>
      </PressableScale>}
    </View>
  );
}

const styles = StyleSheet.create({
  list: { maxHeight: '25%', flexGrow: 0 },
  rows: { paddingHorizontal: space.md },
  row: { paddingVertical: space.sm, borderBottomWidth: StyleSheet.hairlineWidth, borderColor: edge.line },
  title: { color: theme.ink, fontSize: 16, fontWeight: '600' },
  detail: { color: theme.muted, fontSize: 14, marginTop: 3 },
  dismiss: { color: theme.ink, paddingVertical: space.sm, fontWeight: '600' },
});
