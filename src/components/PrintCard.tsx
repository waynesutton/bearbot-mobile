import { createContext, useContext } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text } from 'react-native';
import { useQuery } from 'convex/react';
import { phoneMe, phoneRunners, printsList, type PublishedPrint } from '../lib/api';
import { findPrint, madeOn, readPrintRequest, type PrintRunner } from '../lib/prints';
import { usePairedSession } from '../lib/session';
import { edge, theme, radius, space } from '../lib/theme';

export const DraftRead = createContext<((text: string) => void) | null>(null);

// The runner an open thread is on, so its cards look for that runner's Prints.
export const ThreadRunner = createContext<PrintRunner | undefined>(undefined);

export function usePrints() {
  const { token, deploymentURL } = usePairedSession();
  const me = useQuery(phoneMe, { token });
  const supported = me && me.apiVersion >= 154;
  const prints = useQuery(printsList, supported ? { token } : 'skip');
  const runners = useQuery(phoneRunners, { token });
  const site = me?.site || deploymentURL.replace(/\.convex\.cloud\/?$/, '.convex.site');
  return { prints, runners, site, supported };
}

export function PublishedCard({ item, site, runner }: { item: PublishedPrint; site: string; runner?: string }) {
  const url = site.replace(/\/+$/, '') + '/p/' + encodeURIComponent(item.slug);
  return (
    <Pressable style={styles.card} accessibilityRole="link"
      onPress={() => Linking.openURL(url).catch(() => Alert.alert('Could not open this Print.'))}>
      <Text style={styles.title}>{item.title || 'Untitled Print'}</Text>
      {item.summary ? <Text numberOfLines={3} style={styles.body}>{item.summary}</Text> : null}
      <Text style={styles.detail}>Open Print in browser · v{item.version}{runner ? ` · ${runner}` : ''}</Text>
    </Pressable>
  );
}

export function PrintCard({ id }: { id: string }) {
  const draft = useContext(DraftRead);
  const runner = useContext(ThreadRunner);
  const { prints, runners, site, supported } = usePrints();
  const item = findPrint(prints, id, runner?.runnerId);
  if (item) return <PublishedCard item={item} site={site} runner={madeOn(item, runners)} />;
  const loading = supported !== false && !prints;
  return (
    <Pressable style={styles.card} accessibilityRole="button" disabled={loading || !draft}
      onPress={() => draft?.(readPrintRequest(id, runner?.name))}>
      <Text style={styles.title}>{loading ? 'Looking up Print…' : runner ? `Private Print on ${runner.name}` : 'Print unavailable on this phone'}</Text>
      <Text style={styles.detail}>{id}</Text>
      {!loading && draft ? <Text style={styles.body}>Draft a request to read it in this thread</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: theme.bg, borderWidth: 1, borderColor: edge.line, borderRadius: radius.md, padding: space.md, gap: space.xs },
  title: { color: theme.ink, fontSize: 17, fontWeight: '600' },
  body: { color: theme.ink },
  detail: { color: theme.muted, fontSize: 14 },
});
