// Runners: your Macs and your cloud machines, with a button to start a cloud thread.
import { useEffect, useState } from 'react';
import { ScrollView, StyleSheet, Text, View } from 'react-native';
import { PressableScale } from '../components/PressableScale';
import { router } from 'expo-router';
import { useQuery } from 'convex/react';
import { phoneRunners, type CloudService, type RunnerRow } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { useCloudChoices } from '../lib/use-cloud';
import { edge, theme, radius, space, RUNNER_ONLINE_MS, timeAgo } from '../lib/theme';
import { useAccent } from '../lib/use-accent';

export default function RunnersScreen() {
  const session = usePairedSession();
  const runners = useQuery(phoneRunners, { token: session.token });
  const cloud = useCloudChoices(session.token);
  // One clock for the screen, ticking so a Mac flips to offline without a reload.
  const [now, setNow] = useState(() => Date.now());
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now()), 30_000);
    return () => clearInterval(id);
  }, []);

  if (runners === undefined && cloud === undefined) {
    return <Text style={styles.empty}>Loading runners</Text>;
  }

  const macs = runners ?? [];
  const services = cloud?.services ?? [];

  return (
    <ScrollView style={styles.wrap} contentContainerStyle={styles.list}>
      <Text style={styles.section}>Macs</Text>
      {macs.length === 0 ? (
        <Text style={styles.emptyInline}>No Macs yet. Start Threadbear on your Mac.</Text>
      ) : (
        macs.map((item) => <RunnerCard key={item.runnerId} runner={item} now={now} />)
      )}

      {cloud === null ? null : <Text style={[styles.section, styles.sectionGap]}>Cloud</Text>}
      {cloud === null ? null : cloud === undefined ? (
        <Text style={styles.emptyInline}>Loading cloud machines</Text>
      ) : services.length === 0 ? (
        <Text style={styles.emptyInline}>No cloud machines set up yet. Add one in Threadbear on your Mac under Settings, Runners.</Text>
      ) : (
        services.map((service) => (
          <CloudCard
            key={service.serviceId}
            service={service}
            repoCount={cloud.repos.length}
            onStart={() => router.push({ pathname: '/cloud-new', params: { serviceId: service.serviceId } })}
          />
        ))
      )}
    </ScrollView>
  );
}

// A runner counts as online when it checked in recently, the same rule the backend uses.
function RunnerCard({ runner, now }: { runner: RunnerRow; now: number }) {
  const seen = Date.parse(runner.lastSeenAt);
  const online = !Number.isNaN(seen) && now - seen < RUNNER_ONLINE_MS;
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={[styles.dot, online ? styles.dotOn : styles.dotOff]} />
        <Text style={styles.name} numberOfLines={1}>
          {runner.name}
          {runner.main ? '  (main)' : ''}
        </Text>
        <Text style={styles.meta}>{online ? 'online' : `seen ${timeAgo(runner.lastSeenAt, now)} ago`}</Text>
      </View>
      <Text style={styles.meta}>
        {[runner.version && `v${runner.version}`, runner.threadCount !== undefined && `${runner.threadCount} threads`, runner.pressure && `${runner.pressure} load`, runner.draining && 'draining']
          .filter(Boolean)
          .join('  ·  ')}
      </Text>
    </View>
  );
}

function CloudCard({ service, repoCount, onStart }: { service: CloudService; repoCount: number; onStart: () => void }) {
  const accent = useAccent();
  return (
    <View style={styles.card}>
      <View style={styles.top}>
        <View style={[styles.dot, styles.dotOn]} />
        <Text style={styles.name} numberOfLines={1}>
          {service.name}
        </Text>
        <Text style={styles.meta}>{service.provider}</Text>
      </View>
      <View style={styles.cloudFooter}>
        <Text style={styles.meta}>
          {repoCount} {repoCount === 1 ? 'repo' : 'repos'} ready
        </Text>
        <PressableScale accessibilityRole="button" style={[styles.startBtn, { backgroundColor: accent.fill }]} onPress={onStart}>
          <Text style={[styles.startBtnText, { color: accent.ink }]}>New thread</Text>
        </PressableScale>
      </View>
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  list: { padding: space.md, gap: space.sm },
  section: { fontSize: 13, fontWeight: '600', color: theme.muted, marginBottom: 2, marginLeft: space.xs },
  sectionGap: { marginTop: space.md },
  empty: { color: theme.muted, textAlign: 'center', padding: space.lg, fontSize: 15 },
  emptyInline: { color: theme.muted, fontSize: 14, lineHeight: 20, paddingVertical: space.xs },
  card: { backgroundColor: theme.surface, borderRadius: radius.lg, padding: space.md, gap: space.xs },
  top: { flexDirection: 'row', alignItems: 'center', gap: space.sm },
  dot: { width: 10, height: 10, borderRadius: 5 },
  dotOn: { backgroundColor: theme.running },
  // Offline is a hollow ring, so it reads on the grey card.
  dotOff: { borderWidth: 1.5, borderColor: edge.ring },
  name: { flex: 1, fontSize: 17, fontWeight: '600', color: theme.ink, letterSpacing: -0.2 },
  meta: { fontSize: 13, color: theme.muted },
  cloudFooter: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginTop: space.xs },
  startBtn: { borderRadius: radius.pill, paddingHorizontal: space.md, paddingVertical: 8 },
  startBtnText: { fontSize: 14, fontWeight: '600' },
});
