// Runners: each Mac (or other machine) running Threadbear, and whether it's online.
import { FlatList, StyleSheet, Text, View } from 'react-native';
import { useQuery } from 'convex/react';
import { phoneRunners, type RunnerRow } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { theme, radius, space, RUNNER_ONLINE_MS, timeAgo } from '../lib/theme';

export default function RunnersScreen() {
  const session = usePairedSession();
  const runners = useQuery(phoneRunners, { token: session.token });

  if (runners === undefined) return <Text style={styles.empty}>Loading runners</Text>;

  return (
    <FlatList
      style={styles.wrap}
      data={runners}
      keyExtractor={(r) => r.runnerId}
      contentContainerStyle={runners.length ? styles.list : styles.emptyWrap}
      ListEmptyComponent={<Text style={styles.empty}>No runners yet. Start Threadbear on your Mac.</Text>}
      renderItem={({ item }) => <RunnerCard runner={item} />}
    />
  );
}

// A runner counts as online when it checked in recently, the same rule the backend uses.
function RunnerCard({ runner }: { runner: RunnerRow }) {
  const seen = Date.parse(runner.lastSeenAt);
  const online = !Number.isNaN(seen) && Date.now() - seen < RUNNER_ONLINE_MS;
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={[styles.dot, online ? styles.dotOn : styles.dotOff]} />
        <Text style={styles.name} numberOfLines={1}>
          {runner.name}
          {runner.main ? '  (main)' : ''}
        </Text>
        <Text style={styles.meta}>{online ? 'online' : `seen ${timeAgo(runner.lastSeenAt)} ago`}</Text>
      </View>
      <Text style={styles.meta}>
        {[runner.version && `v${runner.version}`, runner.threadCount !== undefined && `${runner.threadCount} threads`, runner.pressure && `${runner.pressure} load`, runner.draining && 'draining']
          .filter(Boolean)
          .join('  ·  ')}
      </Text>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  list: { padding: space.md, gap: space.sm },
  emptyWrap: { flexGrow: 1, justifyContent: 'center' },
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15 },
  card: { borderWidth: 1, borderColor: theme.line, borderRadius: radius.md, padding: space.md, gap: space.xs },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotOn: { backgroundColor: theme.ink },
  dotOff: { backgroundColor: theme.line },
  name: { flex: 1, fontSize: 16, fontWeight: '600', color: theme.ink },
  meta: { fontSize: 13, color: theme.muted },
});
