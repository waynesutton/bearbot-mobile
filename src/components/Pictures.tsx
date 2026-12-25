// The pictures a thread put in front of you: a reply's ![caption](file), what
// the agent pinned, and the photos in your own messages. The Mac uploads them
// to the backend's file storage, so they show whichever Mac the thread runs on.
import { createContext, useContext } from 'react';
import { Image, Linking, StyleSheet, Text, View } from 'react-native';
import type { PhoneImage } from '../lib/api';
import { PressableScale } from './PressableScale';
import { theme, radius, space } from '../lib/theme';
import { playVideo } from '../lib/video-tools';

// Finds a reply's picture by the address the agent wrote. Set per message.
export const ReplyPictures = createContext<(src: string) => PhoneImage | undefined>(() => undefined);

const open = (url: string) => Linking.openURL(url).catch(() => {});
const isWeb = (src: string) => /^https?:\/\//i.test(src);

// What a picture is, by the type the Mac recorded: a still or GIF draws here,
// a video plays from a line of words, and a live page stays on the Mac.
function kindOf(p: PhoneImage): 'image' | 'video' | 'page' {
  if (p.mediaType?.startsWith('video/')) return 'video';
  if (p.mediaType === 'text/html') return 'page';
  return 'image';
}

// One picture at the bubble's width, in its own shape. Tap opens it full size.
export function Picture({ picture, alt }: { picture: PhoneImage; alt?: string }) {
  const kind = kindOf(picture);
  if (kind === 'page') return <Text style={styles.note}>{alt || 'Live page'}, shown in Threadbear on your Mac</Text>;
  if (kind === 'video') {
    return (
      <Text style={styles.link} accessibilityRole="link" onPress={() => playVideo(picture.url)}>
        Play video{alt ? `: ${alt}` : ''}
      </Text>
    );
  }
  const ratio = picture.width && picture.height ? picture.width / picture.height : 4 / 3;
  return (
    <PressableScale accessibilityRole="imagebutton" accessibilityLabel={alt || 'Picture'} accessibilityHint="Opens the picture full size" onPress={() => open(picture.url)}>
      {/* No taller than about a screen and a half, so a long screenshot doesn't take over the thread. */}
      <Image source={{ uri: picture.url }} resizeMode="contain" style={[styles.picture, { aspectRatio: Math.max(ratio, 0.45) }]} />
    </PressableScale>
  );
}

// A reply's picture, looked up by its address. One from the web draws as it is.
export function ReplyPicture({ src, alt }: { src: string; alt: string }) {
  const find = useContext(ReplyPictures);
  const picture = find(src) ?? (isWeb(src) ? { seq: 0, url: src } : undefined);
  // Not up yet, over 10 MB, or from before the Mac started sending them.
  if (!picture) return <Text style={styles.note}>{alt || 'Picture'}, on your Mac</Text>;
  return <Picture picture={picture} alt={alt} />;
}

// The photos and videos in one of your own messages, small, in the order you added them.
export function SentPictures({ pictures }: { pictures: PhoneImage[] }) {
  if (!pictures.length) return null;
  return (
    <View style={styles.sent}>
      {pictures.map((p, i) => kindOf(p) === 'video' ? (
        <PressableScale key={p.src ?? i} accessibilityRole="button" accessibilityLabel="Play video" onPress={() => playVideo(p.url)}>
          <View style={[styles.thumb, styles.video]}>
            <View style={styles.play} />
          </View>
        </PressableScale>
      ) : (
        <PressableScale key={p.src ?? i} accessibilityRole="imagebutton" accessibilityLabel={`Picture ${i + 1}`} onPress={() => open(p.url)}>
          <Image source={{ uri: p.url }} style={styles.thumb} />
        </PressableScale>
      ))}
    </View>
  );
}

const styles = StyleSheet.create({
  picture: { width: '100%', borderRadius: radius.sm, backgroundColor: theme.bg },
  sent: { flexDirection: 'row', flexWrap: 'wrap', gap: space.xs, marginBottom: space.xs },
  thumb: { width: 72, height: 72, borderRadius: radius.sm, backgroundColor: theme.surface },
  video: { backgroundColor: '#1C1C1E', alignItems: 'center', justifyContent: 'center' },
  // A white triangle, nudged right so it looks centered.
  play: { width: 0, height: 0, marginLeft: 4, borderTopWidth: 10, borderBottomWidth: 10, borderLeftWidth: 16, borderTopColor: 'transparent', borderBottomColor: 'transparent', borderLeftColor: '#FFFFFF' },
  note: { fontSize: 13, color: theme.muted, fontStyle: 'italic' },
  link: { fontSize: 15, lineHeight: 21, color: theme.link, textDecorationLine: 'underline' },
});
