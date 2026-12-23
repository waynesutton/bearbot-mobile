// Settings: light or dark, button colors, haptics, your runners, which Threadbear this iPhone is paired with, the inbox layout, and how to sign out.
import { Alert, Pressable, ScrollView, StyleSheet, Switch, Text, View } from 'react-native';
import { router } from 'expo-router';
import { useQuery } from 'convex/react';
import { phoneRunners } from '../lib/api';
import { isOnline } from '../lib/runners';
import { useState } from 'react';
import Constants from 'expo-constants';
import * as Updates from 'expo-updates';
import { usePairedSession, useSession } from '../lib/session';
import { colorName, type Hex } from '../lib/accent';
import { haptic } from '../lib/motion';
import { useUiStyle, type AppearanceChoice } from '../lib/ui-style';
import { edge, theme, radius, space } from '../lib/theme';
import { accentFor, useAccent } from '../lib/use-accent';

const LOOKS: { id: AppearanceChoice; label: string }[] = [
  { id: 'system', label: 'System' },
  { id: 'light', label: 'Light' },
  { id: 'dark', label: 'Dark' },
];

// Build 1 was locked to light in its Info.plist, so it can't see the iPhone's own setting.
// Light and Dark still work there. Following the iPhone needs build 2 or later.
const followsSystem = Number(Constants.platform?.ios?.buildNumber ?? 0) >= 2;

export default function SettingsScreen() {
  const accent = useAccent();
  const session = usePairedSession();
  const { signOut } = useSession();
  const { style, setStyle, appearance, setAppearance, colors, haptics, setHaptics } = useUiStyle();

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

  const custom = Object.values(colors.projects);
  const host = new URL(session.deploymentURL).host;
  return (
    <ScrollView style={styles.wrap} contentContainerStyle={styles.content}>
      <Text style={styles.section}>General</Text>
      <View style={styles.card}>
        <View style={styles.stack}>
          <Text style={styles.title}>Appearance</Text>
          <View style={styles.segments} accessibilityRole="radiogroup">
            {LOOKS.map(({ id, label }) => {
              const on = appearance === id;
              return (
                <Pressable
                  key={id}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  style={[styles.segment, on && { backgroundColor: accent.fill }]}
                  onPress={() => {
                    if (!on) haptic.select();
                    setAppearance(id);
                  }}
                >
                  <Text style={[styles.segmentText, on && { color: accent.ink }]}>{label}</Text>
                </Pressable>
              );
            })}
          </View>
          {appearance === 'system' && !followsSystem ? (
            <Text style={styles.detail}>This build stays light on System. It follows your iPhone after the next cable install. Light and Dark work now.</Text>
          ) : null}
        </View>
        <View style={styles.rule} />
        <LinkRow
          title="App color"
          detail={colors.app ? `${colorName(colors.app)}, on buttons and your messages.` : 'Pick a color for buttons and your messages.'}
          dots={[colors.app]}
          onPress={() => router.push('/color')}
        />
        <View style={styles.rule} />
        <LinkRow
          title="Project colors"
          detail={custom.length ? `${custom.length} ${custom.length === 1 ? 'project has its' : 'projects have their'} own color.` : 'Give a project its own color.'}
          dots={custom.slice(0, 3)}
          onPress={() => router.push('/project-colors')}
        />
        <View style={styles.rule} />
        <View style={styles.row}>
          <View style={styles.words}>
            <Text style={styles.title}>Haptics</Text>
            <Text style={styles.detail}>A light tap when you press, pick or send.</Text>
          </View>
          <Switch
            accessibilityLabel="Haptics"
            value={haptics}
            onValueChange={(on) => {
              setHaptics(on);
              // Felt only when turning it on: once off, it stays silent.
              haptic.success();
            }}
            trackColor={{ true: accent.fill, false: theme.fill }}
          />
        </View>
        <View style={styles.rule} />
        <LinkRow title="Header icons" detail="Choose the icons at the top of home and their order." onPress={() => router.push('/header-icons')} />
      </View>

      <Text style={styles.section}>Layout</Text>
      <View style={styles.card}>
        <Choice title="Classic" detail="One list of threads, as before." selected={style === 'classic'} onPress={() => setStyle('classic')} />
        <View style={styles.rule} />
        <Choice title="Bot view" detail="Show projects in a grid or list. Tap one to see its threads." selected={style === 'bot'} onPress={() => setStyle('bot')} />
      </View>

      <Text style={styles.section}>Machines</Text>
      <View style={styles.card}>
        <LinkRow
          title="Runners"
          detail={runners === undefined ? 'Your Macs and cloud machines' : `${online} of ${runners.length} ${runners.length === 1 ? 'Mac' : 'Macs'} online`}
          onPress={() => router.push('/runners')}
        />
      </View>

      <Text style={styles.section}>This iPhone</Text>
      <View style={styles.card}>
        <Fact label="Paired as" value={session.name} />
        <View style={styles.rule} />
        <Fact label="Server" value={host} />
        <View style={styles.rule} />
        <Fact label="Backend API version" value={String(session.apiVersion)} />
        <View style={styles.rule} />
        <Fact label="Token good until" value={new Date(session.expiresAt).toLocaleDateString()} />
        <View style={styles.rule} />
        <Fact label="App update" value={updateLabel()} />
      </View>

      <Pressable accessibilityRole="button" style={({ pressed }) => [styles.card, styles.signOut, pressed && styles.pressed]} onPress={confirmSignOut}>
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

function Fact({ label, value }: { label: string; value: string }) {
  return (
    <View style={styles.row}>
      <Text style={styles.title}>{label}</Text>
      <Text style={styles.value} numberOfLines={1}>
        {value}
      </Text>
    </View>
  );
}

// A row that opens another screen. `dots` shows the colors picked there; no color is the default.
function LinkRow({ title, detail, dots = [], onPress }: { title: string; detail: string; dots?: (Hex | undefined)[]; onPress: () => void }) {
  return (
    <Pressable
      accessibilityRole="link"
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => {
        haptic.tap();
        onPress();
      }}
    >
      <View style={styles.words}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
      {dots.map((hex, i) => <View key={i} style={[styles.colorDot, { backgroundColor: accentFor(hex).fill }]} />)}
      <Text style={styles.chevron}>›</Text>
    </Pressable>
  );
}

// One option in a choice group. A radio dot shows which one is on.
function Choice({ title, detail, selected, onPress }: { title: string; detail: string; selected: boolean; onPress: () => void }) {
  const accent = useAccent();
  return (
    <Pressable
      accessibilityRole="radio"
      accessibilityState={{ checked: selected }}
      style={({ pressed }) => [styles.row, pressed && styles.pressed]}
      onPress={() => {
        if (!selected) haptic.select();
        onPress();
      }}
    >
      <View style={styles.words}>
        <Text style={styles.title}>{title}</Text>
        <Text style={styles.detail}>{detail}</Text>
      </View>
      <View style={[styles.radio, selected && styles.radioOn, selected && { backgroundColor: accent.fill }]} />
    </Pressable>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg },
  content: { padding: space.md, paddingBottom: space.lg * 2 },
  section: { fontSize: 13, fontWeight: '600', color: theme.muted, marginTop: space.lg, marginBottom: space.xs, marginLeft: space.md },
  // Rows grouped on one rounded card, split by hairlines that start at the text.
  card: { backgroundColor: theme.surface, borderRadius: radius.lg, borderWidth: StyleSheet.hairlineWidth, borderColor: edge.line, overflow: 'hidden' },
  rule: { height: StyleSheet.hairlineWidth, backgroundColor: theme.line, marginLeft: space.md },
  row: { flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', gap: space.sm, minHeight: 52, paddingHorizontal: space.md, paddingVertical: space.sm + 2 },
  stack: { gap: space.sm, padding: space.md },
  words: { flex: 1, gap: 3 },
  title: { fontSize: 16, fontWeight: '500', color: theme.ink },
  detail: { fontSize: 13, color: theme.muted, lineHeight: 18 },
  value: { flexShrink: 1, fontSize: 15, color: theme.muted },
  chevron: { fontSize: 22, color: theme.muted },
  colorDot: { width: 20, height: 20, borderRadius: 10 },
  pressed: { opacity: 0.6 },
  segments: { flexDirection: 'row', padding: 3, borderRadius: radius.pill, backgroundColor: theme.fill },
  segment: { flex: 1, minHeight: 38, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  segmentText: { fontSize: 15, fontWeight: '600', color: theme.ink },
  radio: { width: 18, height: 18, borderRadius: 9, borderWidth: 1.5, borderColor: edge.ring },
  radioOn: { borderColor: 'transparent' },
  signOut: { marginTop: space.lg, minHeight: 52, alignItems: 'center', justifyContent: 'center' },
  signOutText: { color: theme.danger, fontSize: 16, fontWeight: '600' },
});
