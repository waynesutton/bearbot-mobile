// Pairing: scan the QR code on your Mac, or paste its text. The code is used
// once to get this iPhone's own token, which is saved in the Keychain.
import { useRef, useState } from 'react';
import { ActivityIndicator, Pressable, StyleSheet, Text, TextInput, View } from 'react-native';
import { CameraView, useCameraPermissions } from 'expo-camera';
import { useSession } from '../lib/session';
import { parsePairingText } from '../lib/pairing';
import { haptic } from '../lib/motion';
import { edge, theme, useEdge, radius, space } from '../lib/theme';
import { useAccent } from '../lib/use-accent';

const HOW_TO = 'On your Mac, open Threadbear Settings, go to Phone and browser, and show the pairing code.';

export default function PairScreen() {
  const accent = useAccent();
  const { ink } = useEdge();
  const { pair } = useSession();
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [scanning, setScanning] = useState(false);
  const [permission, requestPermission] = useCameraPermissions();
  const inFlight = useRef(false);

  // Shared by the paste box and the camera. Once a code is read, the camera stops.
  async function submit(raw: string) {
    // A ref, not state: the camera can report the same code twice before a re-render.
    if (inFlight.current) return;
    const pairing = parsePairingText(raw);
    if (!pairing) {
      setError(`That is not a Threadbear pairing code. ${HOW_TO}`);
      return;
    }
    inFlight.current = true;
    setScanning(false);
    setBusy(true);
    setError(null);
    try {
      await pair(pairing);
      haptic.success();
    } catch (e) {
      haptic.error();
      // A code that fails is used up, so a new one is needed from the Mac.
      setError(e instanceof Error ? `${e.message} Show a new code on your Mac and try again.` : 'Pairing failed. Show a new code on your Mac.');
    } finally {
      inFlight.current = false;
      setBusy(false);
    }
  }

  async function startScan() {
    if (!permission?.granted) {
      const result = await requestPermission();
      if (!result.granted) {
        setError('Threadbear needs the camera to read the code. You can paste the code instead.');
        return;
      }
    }
    setError(null);
    setScanning(true);
  }

  return (
    <View style={styles.wrap}>
      <Text style={styles.lead}>{HOW_TO}</Text>

      {scanning ? (
        <View style={styles.cameraBox}>
          <CameraView
            style={StyleSheet.absoluteFill}
            barcodeScannerSettings={{ barcodeTypes: ['qr'] }}
            onBarcodeScanned={({ data }) => submit(data)}
          />
        </View>
      ) : (
        <Pressable accessibilityRole="button" style={[styles.primary, { backgroundColor: accent.fill }]} onPress={startScan} disabled={busy}>
          <Text style={[styles.primaryText, { color: accent.ink }]}>Scan the code</Text>
        </Pressable>
      )}

      <Text style={styles.or}>or paste the code text</Text>
      <TextInput
        style={styles.input}
        value={text}
        onChangeText={setText}
        placeholder="TBPAIR1_..."
        placeholderTextColor={theme.muted}
        autoCapitalize="none"
        autoCorrect={false}
        multiline
        editable={!busy}
      />
      <Pressable
        accessibilityRole="button"
        style={[styles.secondary, { borderColor: ink }, (!text.trim() || busy) && styles.disabled]}
        onPress={() => submit(text)}
        disabled={!text.trim() || busy}
      >
        {busy ? <ActivityIndicator color={theme.ink} /> : <Text style={styles.secondaryText}>Pair this iPhone</Text>}
      </Pressable>

      {error ? <Text style={styles.error}>{error}</Text> : null}
    </View>
  );
}

const styles = StyleSheet.create({
  wrap: { flex: 1, backgroundColor: theme.bg, padding: space.lg, gap: space.sm },
  lead: { fontSize: 15, color: theme.muted, lineHeight: 21 },
  cameraBox: { height: 280, borderRadius: radius.md, overflow: 'hidden', backgroundColor: '#000000' },
  primary: { borderRadius: radius.md, paddingVertical: 14, alignItems: 'center' },
  primaryText: { fontSize: 16, fontWeight: '600' },
  or: { textAlign: 'center', color: theme.muted, marginVertical: space.xs },
  input: {
    borderWidth: 1,
    borderColor: edge.line,
    borderRadius: radius.md,
    padding: space.md,
    minHeight: 96,
    color: theme.ink,
    fontSize: 14,
    textAlignVertical: 'top',
  },
  secondary: { borderWidth: 1, borderRadius: radius.md, paddingVertical: 14, alignItems: 'center' },
  secondaryText: { color: theme.ink, fontSize: 16, fontWeight: '600' },
  disabled: { opacity: 0.4 },
  error: { color: theme.danger, fontSize: 14, lineHeight: 20 },
});
