import { createContext, useContext } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text } from 'react-native';
import { useQuery } from 'convex/react';
import { phoneMe, printsList, type PublishedPrint } from '../lib/api';
import { usePairedSession } from '../lib/session';
import { theme, radius, space } from '../lib/theme';

export const DraftRead = createContext<((text: string) => void) | null>(null);

export function usePrints() {
  const { token, deploymentURL } = usePairedSession();
  const me = useQuery(phoneMe, { token });
  const supported = me && me.apiVersion >= 154;
  const prints = useQuery(printsList, supported ? { token } : 'skip');
  const site = me?.site || deploymentURL.replace(/\.convex\.cloud\/?$/, '.convex.site');
  return { prints, site, supported };
}

export function PublishedCard({ item, site }: { item: PublishedPrint; site: string }) {
  const url = site.replace(/\/+$/, '') + '/p/' + encodeURIComponent(item.slug);
  return (
    <Pressable style={styles.card} accessibilityRole="link"
      onPress={() => Linking.openURL(url).catch(() => Alert.alert('Could not open this Print.'))}>
      <Text style={styles.title}>{item.title || 'Untitled Print'}</Text>
      {item.summary ? <Text numberOfLines={3}>{item.summary}</Text> : null}
      <Text style={styles.detail}>Open Print in browser · v{item.version}</Text>
    </Pressable>
  );
}

export function PrintCard({ id }: { id: string }) {
  const draft = useContext(DraftRead);
  const { prints, site, supported } = usePrints();
  const item = prints?.find((p) => p.id === id);
  if (item) return <PublishedCard item={item} site={site} />;
  const loading = supported !== false && !prints;
  return (
    <Pressable style={styles.card} accessibilityRole="button" disabled={loading || !draft}
      onPress={() => draft?.(`Read Print ${id} on my Mac and show its contents here as Markdown. Describe any charts. Do not publish or change it.`)}>
      <Text style={styles.title}>{loading ? 'Looking up Print…' : 'Print unavailable on this phone'}</Text>
      <Text style={styles.detail}>{id}</Text>
      {!loading && draft ? <Text>Draft a request to read it in this thread</Text> : null}
    </Pressable>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: theme.bg, borderWidth: 1, borderColor: theme.line, borderRadius: radius.md, padding: space.md, gap: space.xs },
  title: { color: theme.ink, fontSize: 17, fontWeight: '600' },
  detail: { color: theme.muted, fontSize: 14 },
});
