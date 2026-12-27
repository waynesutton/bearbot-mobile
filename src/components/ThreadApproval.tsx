import { useEffect, useRef, useState } from 'react';
import { Pressable, StyleSheet, Text, View } from 'react-native';
import { useMutation, useQuery } from 'convex/react';
import { phoneCommand, phoneRespond, type Decision, type ThreadRow } from '../lib/api';
import { radius, space, theme } from '../lib/theme';

type Pending = NonNullable<ThreadRow['pendingApproval']>;
const labels = { allow: 'Allow', allowAlways: 'Always', deny: 'Deny' };

export function ThreadApproval({ pending, token, threadId, live }: {
  pending: Pending; token: string; threadId: string; live: boolean;
}) {
  const respond = useMutation(phoneRespond);
  const locked = useRef(false);
  const [submission, setStatus] = useState<'idle' | 'sending' | 'queued' | 'failed'>('idle');
  // A receipt only means Convex queued the decision. The Mac can still refuse it.
  const [receipt, setReceipt] = useState<string>();
  const result = useQuery(phoneCommand, receipt ? { token, commandId: receipt } : 'skip');
  useEffect(() => {
    if (result?.state === 'failed') {
      locked.current = false;
    }
  }, [result]);
  const status = result?.state === 'failed' ? 'failed' : submission;
  const busy = status === 'sending' || status === 'queued';
  if (pending.kind !== 'approval' || pending.planSeq !== undefined) {
    return <Text style={styles.body}>Open Threadbear to review this request.</Text>;
  }
  const { approvalId, options, title, reason, name, inputSummary } = pending;
  const choices = options.filter((option): option is Decision =>
    option === 'allow' || option === 'allowAlways' || option === 'deny');
  async function decide(decision: Decision) {
    if (!live || locked.current || !choices.includes(decision)) return;
    locked.current = true;
    setStatus('sending');
    try {
      setReceipt(undefined);
      setReceipt(await respond({ token, threadId, approvalId, decision }));
      setStatus('queued');
    } catch {
      locked.current = false;
      setStatus('failed');
    }
  }
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{title}</Text>
      {reason ? <Text style={styles.body}>{reason}</Text> : null}
      <Text selectable style={styles.command}>{inputSummary || name}</Text>
      {!live || !choices.length ? <Text style={styles.body}>Open Threadbear to review this request.</Text> : (
        <View style={styles.row}>
          {choices.map((choice) => (
            <Pressable key={choice} accessibilityRole="button" disabled={busy}
              style={styles.button} onPress={() => decide(choice)}>
              <Text style={styles.title}>{labels[choice]}</Text>
            </Pressable>
          ))}
        </View>
      )}
      {status === 'sending' ? <Text style={styles.body}>Sending decision…</Text> : null}
      {status === 'queued' ? <Text style={styles.body}>Waiting for your Mac…</Text> : null}
      {status === 'failed' ? <Text style={styles.body}>{result?.note || 'Couldn’t send. Try again.'}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: theme.surface, padding: space.md, gap: space.sm, borderRadius: radius.lg },
  title: { color: theme.ink, fontSize: 16, fontWeight: '600' },
  body: { color: theme.muted, fontSize: 15 },
  command: { color: theme.ink, fontFamily: 'Courier', fontSize: 14 },
  row: { flexDirection: 'row', flexWrap: 'wrap', gap: space.sm },
  button: { flexGrow: 1, minHeight: 44, alignItems: 'center', justifyContent: 'center', backgroundColor: theme.fill, borderRadius: radius.pill, paddingHorizontal: space.sm },
});
