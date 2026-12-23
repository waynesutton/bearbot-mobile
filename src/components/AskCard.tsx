// The agent's open questions, under its last reply. Tap an answer for each
// question you want to answer, then send them as one message, here or with the
// arrow by the message box. The screen holds the picks, so both send the same.
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import { pickedAnswers, webLinks, type Ask } from '../lib/asks';
import { haptic } from '../lib/motion';
import { edge, theme, radius, space } from '../lib/theme';
import { useAccent } from '../lib/use-accent';
import { PressableScale } from './PressableScale';

export function AskCard({
  asks,
  picks,
  onPicks,
  sending,
  blocked,
  onSend,
}: {
  asks: Ask[];
  // Ask index to option index.
  picks: Record<number, number>;
  onPicks: (picks: Record<number, number>) => void;
  sending: boolean;
  // A photo is still uploading, or failed.
  blocked: boolean;
  onSend: () => void;
}) {
  const accent = useAccent();
  const picked = pickedAnswers(asks, picks);
  const open = asks.filter((a) => !a.ticked && a.options?.length).length;

  return (
    <View style={styles.card}>
      {asks.map((ask, i) =>
        ask.ticked ? null : (
          <View key={i} style={styles.ask}>
            <Text style={styles.question}>{ask.action}</Text>
            {ask.why ? <Text style={styles.why}>{ask.why}</Text> : null}
            {webLinks(ask).map((l) => (
              <Text key={l.url} accessibilityRole="link" style={styles.link} onPress={() => Linking.openURL(l.url).catch(() => {})}>
                {l.title || l.url}
              </Text>
            ))}
            {ask.options?.map((label, n) => {
              const on = picks[i] === n;
              const note = ask.optionNotes?.[n];
              return (
                <PressableScale
                  key={n}
                  accessibilityRole="radio"
                  accessibilityState={{ checked: on }}
                  disabled={sending}
                  style={[styles.option, on && { backgroundColor: accent.fill }]}
                  onPress={() => {
                    haptic.select();
                    // Tapping the picked answer again takes it back.
                    const next = { ...picks };
                    if (on) delete next[i];
                    else next[i] = n;
                    onPicks(next);
                  }}
                >
                  <View style={[styles.radio, on && styles.radioOn, on && { backgroundColor: accent.ink }]} />
                  <View style={styles.optionText}>
                    <Text style={[styles.optionLabel, on && { color: accent.ink }]}>
                      {label}
                      {ask.suggested === n ? <Text style={[styles.suggested, on && { color: accent.faint }]}>{'  Suggested'}</Text> : null}
                    </Text>
                    {note ? <Text style={[styles.optionNote, on && { color: accent.faint }]}>{note}</Text> : null}
                  </View>
                </PressableScale>
              );
            })}
          </View>
        ),
      )}
      {open ? (
        <PressableScale
          accessibilityRole="button"
          style={[styles.send, { backgroundColor: accent.fill }, (!picked.length || sending || blocked) && styles.disabled]}
          disabled={!picked.length || sending || blocked}
          onPress={onSend}
        >
          {sending ? (
            <ActivityIndicator color={accent.ink} />
          ) : (
            <Text style={[styles.sendText, { color: accent.ink }]}>{picked.length > 1 ? `Send ${picked.length} answers` : 'Send answer'}</Text>
          )}
        </PressableScale>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { borderWidth: 1, borderColor: edge.line, borderRadius: radius.lg, padding: space.md, gap: space.md, marginTop: space.xs },
  ask: { gap: space.xs + 2 },
  question: { fontSize: 15, lineHeight: 21, fontWeight: '600', color: theme.ink },
  why: { fontSize: 13, lineHeight: 18, color: theme.muted },
  link: { fontSize: 14, color: theme.link, textDecorationLine: 'underline' },
  option: { flexDirection: 'row', alignItems: 'flex-start', gap: space.sm, backgroundColor: theme.surface, borderRadius: radius.md, paddingHorizontal: space.sm + 2, paddingVertical: space.sm },
  radio: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: edge.ring, marginTop: 2 },
  radioOn: { borderColor: 'transparent' },
  optionText: { flex: 1, gap: 2 },
  optionLabel: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: theme.ink },
  suggested: { fontSize: 12, fontWeight: '500', color: theme.muted },
  optionNote: { fontSize: 13, lineHeight: 18, color: theme.muted },
  send: { height: 44, borderRadius: radius.pill, alignItems: 'center', justifyContent: 'center' },
  sendText: { fontSize: 15, fontWeight: '600' },
  disabled: { opacity: 0.4 },
});
