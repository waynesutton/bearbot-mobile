import { useState } from 'react';
import { Alert, Pressable, ScrollView, SectionList, StyleSheet, Text, View } from 'react-native';
import { router } from 'expo-router';
import { Markdown } from '../components/Markdown';
import { PublishedCard, usePrints } from '../components/PrintCard';
import { filePickerAvailable, loadFilePicker } from '../lib/picker';
import { groupPrints, LIST_PRINTS_REQUEST, type PrintRunner } from '../lib/prints';
import { radius, space, theme } from '../lib/theme';

export default function PrintsScreen() {
  const { prints, runners, site, supported } = usePrints();
  const [file, setFile] = useState<{ name: string; text: string }>();
  const [source, setSource] = useState(false);
  const [busy, setBusy] = useState(false);

  async function chooseMarkdown() {
    if (!filePickerAvailable) return Alert.alert('Opening files requires a newer Bearbot build.');
    setBusy(true);
    try {
      const picker = await loadFilePicker();
      const result = await picker.getDocumentAsync({ copyToCacheDirectory: true });
      if (result.canceled) return;
      const asset = result.assets[0];
      if (!/\.(md|markdown)$/i.test(asset.name)) return Alert.alert('Choose a .md or .markdown file.');
      if ((asset.size ?? 0) > 512 * 1024) return Alert.alert('Choose a file under 512 KB.');
      const text = await (await fetch(asset.uri)).text();
      if (text.length > 512 * 1024) return Alert.alert('Choose a file under 512 KB.');
      setSource(false);
      setFile({ name: asset.name, text });
    } catch {
      Alert.alert('Could not read that file', 'Check that it’s downloaded in Files and try again.');
    } finally {
      setBusy(false);
    }
  }

  if (file) return (
    <View style={styles.reader}>
      <View style={styles.toolbar}>
        <Pressable accessibilityRole="button" onPress={() => setFile(undefined)} style={styles.button}>
          <Text style={styles.label}>Close</Text>
        </Pressable>
        <Text numberOfLines={1} style={styles.filename}>{file.name}</Text>
        <Pressable accessibilityRole="button" onPress={() => setSource(!source)} style={styles.button}>
          <Text style={styles.label}>{source ? 'Reader' : 'Source'}</Text>
        </Pressable>
      </View>
      <ScrollView contentContainerStyle={styles.content}>
        {source ? <Text selectable style={styles.source}>{file.text}</Text> : <Markdown text={file.text || 'This file is empty.'} />}
      </ScrollView>
    </View>
  );

  return (
    <SectionList
      contentContainerStyle={styles.content}
      stickySectionHeadersEnabled={false}
      // Runner names come with the runners, so wait for both rather than show a wrong one first.
      sections={prints && runners ? groupPrints(prints, runners) : []}
      keyExtractor={(item) => item.slug}
      renderSectionHeader={({ section }) => <Text accessibilityRole="header" style={styles.runner}>{section.title}</Text>}
      ListHeaderComponent={
        <View style={styles.header}>
          <Pressable accessibilityRole="button" style={styles.button} disabled={busy} onPress={chooseMarkdown}>
            <Text style={styles.label}>{busy ? 'Opening…' : 'Open Markdown from Files'}</Text>
          </Pressable>
          <Text accessibilityRole="header" style={styles.title}>Published Prints</Text>
        </View>
      }
      ListEmptyComponent={<Text style={styles.note}>{supported === false ? 'Update Threadbear on your Mac to load Prints.' : prints && runners ? 'No published Prints on any runner yet.' : 'Loading Prints…'}</Text>}
      renderItem={({ item }) => <PublishedCard item={item} site={site} />}
      ListFooterComponent={<PrivatePrints runners={(runners ?? []).filter((r) => !r.draining)} />}
    />
  );
}

// A private Print never leaves the runner that made it. This opens a new thread
// there with the request filled in, and nothing is sent until you start it.
function PrivatePrints({ runners }: { runners: PrintRunner[] }) {
  if (!runners.length) return null;
  return (
    <View style={styles.private}>
      <Text accessibilityRole="header" style={styles.title}>Private Prints</Text>
      <Text style={styles.note}>These stay on the runner that made them. Pick one to start a thread there that lists its Prints.</Text>
      {runners.map((r) => (
        <Pressable
          key={r.runnerId}
          accessibilityRole="button"
          style={styles.button}
          onPress={() => router.push({ pathname: '/new-thread', params: { runnerId: r.runnerId, text: LIST_PRINTS_REQUEST } })}>
          <Text style={styles.label}>Ask {r.name}</Text>
        </Pressable>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  reader: { flex: 1 },
  toolbar: { flexDirection: 'row', alignItems: 'center', gap: space.sm, padding: space.sm },
  filename: { flex: 1, color: theme.ink, fontWeight: '600', textAlign: 'center' },
  content: { padding: space.md, paddingBottom: 60, gap: space.sm },
  header: { gap: space.lg },
  button: { padding: space.md, borderRadius: radius.md, backgroundColor: theme.surface },
  label: { fontSize: 16, fontWeight: '600', color: theme.ink, textAlign: 'center' },
  source: { color: theme.ink },
  runner: { fontSize: 13, fontWeight: '600', color: theme.muted, marginLeft: space.xs, marginTop: space.xs },
  private: { gap: space.sm, marginTop: space.md },
  title: { fontSize: 20, fontWeight: '700', color: theme.ink },
  note: { color: theme.muted, lineHeight: 21 },
});
