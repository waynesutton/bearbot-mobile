// Settings: which Threadbear this iPhone is paired with, and how to sign out.
import { Alert, Pressable, StyleSheet, Text, View } from 'react-native';
import { usePairedSession, useSession } from '../lib/session';
import { theme, radius, space } from '../lib/theme';

export default function SettingsScreen() {
  const session = usePairedSession();
  const { signOut } = useSession();

  // Signing out deletes the token from this iPhone. Clearing the session
  // remounts the screens, and the launch screen sends the phone to pairing.
  function confirmSignOut() {
    Alert.alert('Sign out of Threadbear?', 'This iPhone will need a new pairing code from your Mac to get back in.', [
      { text: 'Cancel', style: 'cancel' },
      { text: 'Sign out', style: 'destructive', onPress: () => signOut() },
    ]);
  }

  const host = new URL(session.deploymentURL).host;
  return (
    <View style={styles.wrap}>
      <Row label="Paired as" value={session.name} />
      <Row label="Server" value={host} />
      <Row label="Backend API version" value={String(session.apiVersion)} />
      <Row label="Token good until" value={new Date(session.expiresAt).toLocaleDateString()} />

      <Pressable accessibilityRole="button" style={styles.signOut} onPress={confirmSignOut}>
        <Text style={styles.signOutText}>Sign out</Text>
      </Pressable>
    </View>
  );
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

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg, padding: space.md, gap: space.sm },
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
