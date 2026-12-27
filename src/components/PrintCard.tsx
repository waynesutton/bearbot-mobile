import { createContext, useContext } from 'react';
import { Alert, Linking, Pressable, StyleSheet, Text, View } from 'react-native';
import { useQuery } from 'convex/react';
import { phoneMe, phoneRunners, printsList, type PublishedPrint } from '../lib/api';
import { findPrint, madeOn, privateLinkRequest, privatePrintUrl, readPrintRequest, type PrintRunner } from '../lib/prints';
import { usePairedSession } from '../lib/session';
import { edge, theme, radius, space } from '../lib/theme';

export const PrivateLinks = createContext(new Map<string, string>());

export function openPrivatePrint(url: string) {
  return Linking.openURL(url).catch(() => Alert.alert('Could not open this private Print.'));
}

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
  return { prints, runners, site, supported, privateSupported: !!me && me.apiVersion >= 205 };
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
  const { prints, runners, site, supported, privateSupported } = usePrints();
  const url = privatePrintUrl(site, useContext(PrivateLinks).get(id) ?? '');
  const item = findPrint(prints, id, runner?.runnerId);
  if (item && !url) return <PublishedCard item={item} site={site} runner={madeOn(item, runners)} />;
  const loading = supported !== false && !prints;
  return (
    <View style={styles.card}>
      <Text style={styles.title}>{url ? 'Private Print' : loading ? 'Looking up Print…' : runner ? `Private Print on ${runner.name}` : 'Print unavailable on this phone'}</Text>
      <Text style={styles.detail}>{id}</Text>
      {url ? (
        <Pressable style={styles.action} accessibilityRole="link" onPress={() => openPrivatePrint(url)}>
          <Text style={styles.body}>Open private Print in browser</Text>
          <Text style={styles.detail}>{url.split('/').pop()} · Threadbear sign-in required</Text>
        </Pressable>
      ) : !loading && draft && privateSupported ? (
        <>
          <Text style={styles.detail}>A private link syncs this static Print and future versions to your backend. Only you can open it.</Text>
          <Pressable style={styles.action} accessibilityRole="button" onPress={() => draft(privateLinkRequest(id))}>
            <Text style={styles.body}>Draft private link request</Text>
          </Pressable>
        </>
      ) : null}
      {!loading && draft ? (
        <Pressable style={styles.action} accessibilityRole="button" onPress={() => draft(readPrintRequest(id, runner?.name))}>
          <Text style={styles.body}>Draft a request to read as text</Text>
        </Pressable>
      ) : null}
    </View>
  );
}

const styles = StyleSheet.create({
  card: { backgroundColor: theme.bg, borderWidth: 1, borderColor: edge.line, borderRadius: radius.md, padding: space.md, gap: space.xs },
  title: { color: theme.ink, fontSize: 17, fontWeight: '600' },
  action: { minHeight: 44, justifyContent: 'center', gap: space.xs },
  body: { color: theme.ink },
  detail: { color: theme.muted, fontSize: 14 },
});
