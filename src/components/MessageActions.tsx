import { Modal, Platform, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { theme, space } from '../lib/theme';
import { useAccent } from '../lib/use-accent';
import { CopyButton } from './CopyButton';
import { PressableScale } from './PressableScale';

export function MessageActions({ text, mine, select }: { text: string; mine: boolean; select: () => void }) {
  return (
    <View style={styles.actions}>
      <CopyButton text={text} label={mine ? 'Copy prompt' : 'Copy reply'} />
      <PressableScale accessibilityRole="button" onPress={select} style={styles.select}>
        <Text style={styles.label}>Select text</Text>
      </PressableScale>
    </View>
  );
}

// One UITextView lets the handles travel across paragraphs, lists and code.
// Keep a snapshot so a streaming reply can't move the selection.
export function SelectionSheet({ text, close }: { text: string; close: () => void }) {
  const accent = useAccent();
  return (
    <Modal presentationStyle="pageSheet" animationType="slide" onRequestClose={close} allowSwipeDismissal>
      <SafeAreaView edges={['bottom', 'left', 'right']} style={styles.sheet}>
        <View style={styles.header}>
          <Text accessibilityRole="header" style={styles.title}>Select text</Text>
          <CopyButton text={text} label="Copy all" />
          <PressableScale accessibilityRole="button" style={styles.done} onPress={close}>
            <Text style={[styles.title, { color: accent.fill }]}>Done</Text>
          </PressableScale>
        </View>
        <Text style={styles.hint}>Touch and hold a word, then drag the handles to copy a passage.</Text>
        {Platform.OS === 'ios' ? (
          <TextInput multiline readOnly defaultValue={text} style={styles.body} />
        ) : (
          <ScrollView><Text selectable style={styles.body}>{text}</Text></ScrollView>
        )}
      </SafeAreaView>
    </Modal>
  );
}

const styles = StyleSheet.create({
  actions: { flexDirection: 'row', alignItems: 'center', gap: space.xs },
  select: { minHeight: 40, justifyContent: 'center', paddingHorizontal: space.xs },
  label: { fontSize: 13, color: theme.muted },
  sheet: { flex: 1, backgroundColor: theme.bg, paddingHorizontal: space.md },
  header: { flexDirection: 'row', alignItems: 'center', gap: space.md, paddingTop: space.sm },
  title: { fontSize: 17, fontWeight: '600', color: theme.ink, flexShrink: 1 },
  done: { marginLeft: 'auto', minHeight: 44, justifyContent: 'center' },
  hint: { fontSize: 14, color: theme.muted, marginVertical: space.sm },
  body: { flex: 1, fontSize: 17, lineHeight: 25, color: theme.ink, padding: 0 },
});
