// Our own native video code, in modules/video-tools: it makes a clip small
// enough to send, and plays one in Apple's player. Builds from before 1.27.0
// don't have it, so there the picker only offers photos and a video opens in the browser.
import { Linking } from 'react-native';
import { requireOptionalNativeModule } from 'expo';
import { photosAvailable } from './picker';

type FittedVideo = { uri: string; poster?: string | null; seconds: number; bytes: number };
type VideoTools = {
  fit: (uri: string, maxBytes: number) => Promise<FittedVideo>;
  play: (url: string) => Promise<void>;
};

const native = requireOptionalNativeModule<VideoTools>('VideoTools');

export const videosAvailable = photosAvailable && native != null;

export function fitVideo(uri: string, maxBytes: number): Promise<FittedVideo> {
  if (!native) return Promise.reject(new Error('Sending videos needs a cable install.'));
  return native.fit(uri, maxBytes).catch((e) => {
    // Expo puts its own words in front of ours: "Calling the 'fit' function has failed → Caused by: ...".
    const said = e instanceof Error ? e.message.split('Caused by: ').pop()?.trim() : '';
    throw new Error(said || 'Could not get that video ready.');
  });
}

export function playVideo(url: string) {
  const inBrowser = () => Linking.openURL(url).catch(() => {});
  if (native) native.play(url).catch(inBrowser);
  else inBrowser();
}
