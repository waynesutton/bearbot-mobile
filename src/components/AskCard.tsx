// The agent's open questions, under its last reply. Tap an answer for each
// question you want to answer, then send them as one message.
import { useState } from 'react';
import { ActivityIndicator, Linking, StyleSheet, Text, View } from 'react-native';
import { answersMessage, pickedAnswers, webLinks, type Ask, type AskAnswer } from '../lib/asks';
import { haptic } from '../lib/motion';
import { edge, theme, radius, space } from '../lib/theme';
import { PressableScale } from './PressableScale';

export function AskCard({
  asks,
  extra,
  sending,
  onSend,
}: {
  asks: Ask[];
  // What's typed in the message box. It goes after the answers.
  extra: string;
  sending: boolean;
  onSend: (text: string, answers: AskAnswer[]) => void;
}) {
  // Ask index to option index.
  const [picks, setPicks] = useState<Record<number, number>>({});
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
                  style={[styles.option, on && styles.optionOn]}
                  onPress={() => {
                    haptic.select();
                    // Tapping the picked answer again takes it back.
                    setPicks((p) => {
                      const next = { ...p };
                      if (on) delete next[i];
                      else next[i] = n;
                      return next;
                    });
                  }}
                >
                  <View style={[styles.radio, on && styles.radioOn]} />
                  <View style={styles.optionText}>
                    <Text style={[styles.optionLabel, on && styles.optionLabelOn]}>
                      {label}
                      {ask.suggested === n ? <Text style={[styles.suggested, on && styles.suggestedOn]}>{'  Suggested'}</Text> : null}
                    </Text>
                    {note ? <Text style={[styles.optionNote, on && styles.optionNoteOn]}>{note}</Text> : null}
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
          style={[styles.send, (!picked.length || sending) && styles.disabled]}
          disabled={!picked.length || sending}
          onPress={() => onSend(answersMessage(asks, picks, extra), picked.map((p) => p.answer))}
        >
          {sending ? (
            <ActivityIndicator color={theme.inverseInk} />
          ) : (
            <Text style={styles.sendText}>{picked.length > 1 ? `Send ${picked.length} answers` : 'Send answer'}</Text>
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
  optionOn: { backgroundColor: theme.inverse },
  radio: { width: 16, height: 16, borderRadius: 8, borderWidth: 1.5, borderColor: edge.ring, marginTop: 2 },
  radioOn: { borderColor: 'transparent', backgroundColor: theme.inverseInk },
  optionText: { flex: 1, gap: 2 },
  optionLabel: { fontSize: 15, lineHeight: 20, fontWeight: '600', color: theme.ink },
  optionLabelOn: { color: theme.inverseInk },
  suggested: { fontSize: 12, fontWeight: '500', color: theme.muted },
  suggestedOn: { color: theme.line },
  optionNote: { fontSize: 13, lineHeight: 18, color: theme.muted },
  optionNoteOn: { color: theme.line },
  send: { height: 44, borderRadius: radius.pill, backgroundColor: theme.inverse, alignItems: 'center', justifyContent: 'center' },
  sendText: { color: theme.inverseInk, fontSize: 15, fontWeight: '600' },
  disabled: { opacity: 0.4 },
});
