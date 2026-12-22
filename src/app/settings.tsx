// Settings: your runners, which Threadbear this iPhone is paired with, the inbox layout, and how to sign out.
import { Alert, Pressable, ScrollView, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from 'convex/react';
import { phoneRunners } from '../lib/api';
import { isOnline } from '../lib/runners';
import { useState } from 'react';
import * as Updates from 'expo-updates';
import { usePairedSession, useSession } from '../lib/session';
import { useUiStyle } from '../lib/ui-style';
import { theme, radius, space } from '../lib/theme';

export default function SettingsScreen() {
  const session = usePairedSession();
  const { signOut } = useSession();
  const { style, setStyle } = useUiStyle();

  // Signing out deletes the token from this iPhone. Clearing the session
  // remounts the screens, and the launch screen sends the phone to pairing.
  function confirmSignOut() {
    Alert.alert('Sign out of Bearbot?', 'This iPhone will need a new pairing code from your Mac to get back in.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => signOut() },
    ]);
  }

  const runners = useQuery(phoneRunners, { token: session.token });
  // Read once per visit: enough for a summary, and the Runners screen keeps its own clock.
  const [now] = useState(() => Date.now());
  const online = runners?.filter((r) => isOnline(r, now)).length;

  const host = new URL(session.deploymentURL).host;
  return (
    <ScrollView style={styles.wrap} contentContainerStyle={styles.content}>
      <Pressable accessibilityRole="link" style={({ pressed }) => [styles.link, pressed && styles.linkPressed]} onPress={() => router.push('/runners')}>
        <View style={styles.choiceText}>
          <Text style={styles.choiceTitle}>Runners</Text>
          <Text style={styles.choiceDetail}>
            {runners === undefined ? 'Your Macs and cloud machines' : `${online} of ${runners.length} ${runners.length === 1 ? 'Mac' : 'Macs'} online`}
          </Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>

      <Text style={styles.section}>This iPhone</Text>
      <Row label="Paired as" value={session.name} />
      <Row label="Server" value={host} />
      <Row label="Backend API version" value={String(session.apiVersion)} />
      <Row label="Token good until" value={new Date(session.expiresAt).toLocaleDateString()} />
      <Row label="App update" value={updateLabel()} />

      <Text style={styles.section}>Layout</Text>
      <Choice
        title="Classic"
        detail="One list of threads, as before."
        selected={style === 'classic'}
        onPress={() => setStyle('classic')}
      />
      <Choice
        title="Bot view"
        detail="Show projects in a grid or list. Tap one to see its threads."
        selected={style === 'bot'}
        onPress={() => setStyle('bot')}
      />
      <Pressable accessibilityRole="link" style={({ pressed }) => [styles.link, pressed && styles.linkPressed]} onPress={() => router.push('/header-icons')}>
        <View style={styles.choiceText}>
          <Text style={styles.choiceTitle}>Header icons</Text>
          <Text style={styles.choiceDetail}>Choose the icons at the top of home and their order.</Text>
        </View>
        <Text style={styles.chevron}>›</Text>
      </Pressable>

      <Pressable accessibilityRole="button" style={styles.signOut} onPress={confirmSignOut}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </ScrollView>
  );
}

// When the running code was published, so you can tell an over the air update
// has landed. "Built in" means the code that shipped inside the installed build.
function updateLabel(): string {
  if (Updates.isEmbeddedLaunch || !Updates.createdAt) return 'Built in';
  return Updates.createdAt.toLocaleString();
}

function Row({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.label}>{label}</Text>
      <Text style={styles.value} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

// One option in a choice group. A radio dot shows which one is on.
function Choice({ title, detail, selected, onPress }: { title: string; detail: string; selected: boolean; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={[styles.choice, selected && styles.choiceOn]}
      onPress={onPress}
    >
      <View style={styles.choiceText}>
        <Text style={styles.choiceTitle}>{title}</Text>
        <Text style={styles.choiceDetail}>{detail}</Text>
      </View>
      <View style={[styles.radio, selected && styles.radioOn]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  content: { padding: space.md, gap: space.sm, paddingBottom: space.lg * 2 },
  link: { flexDirection: 'row', alignItems: 'center', gap: space.sm, backgroundColor: theme.surface, borderRadius: radius.lg, padding: space.md },
  linkPressed: { opacity: 0.6 },
  chevron: { fontSize: 22, color: theme.muted },
  section: { fontSize: 13, fontWeight: '600', color: theme.muted, marginTop: space.lg },
  choice: {
    flexDirection: 'row',
    alignItems: 'center',
    gap: space.sm,
    borderWidth: 1,
    borderColor: theme.line,
    borderRadius: radius.md,
    padding: space.md,
  },
  choiceOn: { borderColor: theme.ink },
  choiceText: { flex: 1, gap: space.xs },
  choiceTitle: { fontSize: 16, fontWeight: '600', color: theme.ink },
  choiceDetail: { fontSize: 13, color: theme.muted, lineHeight: 18 },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: theme.ink, backgroundColor: theme.bg },
  radioOn: { backgroundColor: theme.ink },
  row: {
    flexDirection: 'row',
    justifyContent: 'space-between',
    alignItems: 'center',
    paddingVertical: space.sm,
    borderBottomWidth: StyleSheet.hairlineWidth,
    borderBottomColor: theme.line,
  },
  label: { fontSize: 15, color: theme.muted },
  value: { fontSize: 15, color: theme.ink, maxWidth: '60%' },
  signOut: { marginTop: space.lg, borderWidth: 1, borderColor: theme.danger, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center' },
  signOutText: { color: theme.danger, fontSize: 16, fontWeight: '600' },
});
