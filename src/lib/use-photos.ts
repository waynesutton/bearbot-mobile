// Attachments for the next message, shared by the thread composer and the
// new thread screen. Each one uploads as soon as it's picked, so sending never waits on it.
import { useRef, useState } from 'react';
import { useMutation } from 'convex/react';
import { phoneDiscardImage, phoneImageUploadUrl } from './api';
import { loadClipboard, loadFilePicker, loadPicker, loadScanner } from './picker';
import { haptic } from './motion';
import { MAX_PHOTOS, MAX_RECORD_SECONDS, MAX_UPLOAD_BYTES, pickedFile, uploadMedia, type SentDocument, type SentVideo } from './uploads';
import { fitVideo } from './video-tools';
import type { TrayPhoto } from '../components/PhotoTray';

export function usePhotos(token: string, onError: (message: string | null) => void) {
  const getUploadUrl = useMutation(phoneImageUploadUrl);
  const discardImage = useMutation(phoneDiscardImage);
  const [photos, setPhotos] = useState<TrayPhoto[]>([]);
  const nextKey = useRef(0);
  // Photos removed while still uploading: their upload is taken back when it finishes.
  const removed = useRef(new Set<string>());

  function add(assets: { uri: string; name?: string; mimeType?: string | null; type?: string | null }[]) {
    const room = MAX_PHOTOS - photos.length;
    const added: TrayPhoto[] = assets.slice(0, room).map((a) => ({
      key: String(nextKey.current++),
      name: a.name,
      kind: a.type === 'file' ? 'file' : a.type === 'video' ? 'video' : 'photo',
      uri: a.uri,
      mimeType: a.mimeType ?? 'image/jpeg',
      status: 'uploading',
    }));
    if (assets.length > room) onError(`A message can carry ${MAX_PHOTOS} attachments at most.`);
    setPhotos((prev) => [...prev, ...added]);
    for (const p of added) {
      upload(p)
        .then((storageId) => {
          if (!storageId) return;
          if (removed.current.has(p.key)) {
            discardImage({ token, storageId }).catch(() => {});
            return;
          }
          setPhotos((prev) => prev.map((x) => (x.key === p.key ? { ...x, status: 'ready', storageId } : x)));
        })
        .catch((e) => {
          if (removed.current.has(p.key)) return;
          haptic.error();
          setPhotos((prev) => prev.map((x) => (x.key === p.key ? { ...x, status: 'failed' } : x)));
          onError(e instanceof Error ? e.message : `Could not upload the ${p.kind}.`);
        });
    }
  }

  // A video is made to fit first. Nothing goes up if it was removed meanwhile.
  async function upload(p: TrayPhoto): Promise<string | null> {
    if (p.kind !== 'video') return uploadMedia(() => getUploadUrl({ token }), p.uri, p.mimeType, p.kind);
    const video = await fitVideo(p.uri, MAX_UPLOAD_BYTES);
    if (removed.current.has(p.key)) return null;
    setPhotos((prev) => prev.map((x) => (x.key === p.key ? { ...x, poster: video.poster ?? undefined, seconds: video.seconds } : x)));
    return uploadMedia(() => getUploadUrl({ token }), video.uri, 'video/mp4', 'video');
  }

  function remove(key: string) {
    const photo = photos.find((p) => p.key === key);
    removed.current.add(key);
    setPhotos((prev) => prev.filter((p) => p.key !== key));
    if (photo?.storageId) discardImage({ token, storageId: photo.storageId }).catch(() => {});
  }

  async function pickFromLibrary() {
    const ImagePicker = await loadPicker();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      quality: 0.8,
      // Hands back JPEG instead of HEIC, which every agent can read.
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Compatible,
    });
    if (!result.canceled) add(result.assets);
  }

  async function takePhoto() {
    const ImagePicker = await loadPicker();
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      onError('Bearbot needs camera access to take a photo. Turn it on in iPhone Settings, Bearbot.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({ mediaTypes: ['images'], quality: 0.8 });
    if (!result.canceled) add(result.assets);
  }

  // Saved videos. Apart from photos, because they come as they're stored:
  // asking iOS for a compatible copy converts each one first, with nothing on screen.
  async function pickVideos() {
    const ImagePicker = await loadPicker();
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['videos'],
      allowsMultipleSelection: true,
      selectionLimit: MAX_PHOTOS - photos.length,
      preferredAssetRepresentationMode: ImagePicker.UIImagePickerPreferredAssetRepresentationMode.Current,
    });
    if (!result.canceled) add(result.assets);
  }

  // Apple's camera, on video. iOS asks for the microphone itself the first time.
  async function takeVideo() {
    const ImagePicker = await loadPicker();
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      onError('Bearbot needs camera access to record a video. Turn it on in iPhone Settings, Bearbot.');
      return;
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['videos'],
      videoMaxDuration: MAX_RECORD_SECONDS,
      videoQuality: ImagePicker.UIImagePickerControllerQualityType.High,
    });
    if (!result.canceled) add(result.assets);
  }

  // The scanner finds the page's edges and hands back one flattened picture a page.
  async function scanDocument() {
    const { default: Scanner, ResponseType, ScanDocumentResponseStatus } = await loadScanner();
    const room = MAX_PHOTOS - photos.length;
    const result = await Scanner.scanDocument({ maxNumDocuments: room, croppedImageQuality: 80, responseType: ResponseType.ImageFilePath });
    if (result.status !== ScanDocumentResponseStatus.Success || !result.scannedImages?.length) return;
    add(result.scannedImages.map((path) => ({ uri: path.startsWith('file://') ? path : `file://${path}`, mimeType: 'image/jpeg' })));
  }

  // Use the filename after selection so generic MIME types still work in Files.
  async function chooseFiles() {
    const Files = await loadFilePicker();
    const result = await Files.getDocumentAsync({ type: '*/*', multiple: true, copyToCacheDirectory: true });
    if (result.canceled) return;
    add(result.assets.map(pickedFile));
  }

  // The picture last copied on the phone. iOS may ask before it hands it over.
  async function pasteImage() {
    const Clipboard = await loadClipboard();
    // Looking for a picture never asks, so an empty clipboard says so plainly.
    if (!(await Clipboard.hasImageAsync())) {
      onError('There is no copied picture to paste. Copy one first.');
      return;
    }
    const image = await Clipboard.getImageAsync({ format: 'jpeg', jpegQuality: 0.8 });
    if (!image) {
      onError('Bearbot could not read the copied picture. Tap Allow Paste when iPhone asks.');
      return;
    }
    add([{ uri: image.data, mimeType: 'image/jpeg' }]);
  }

  function paste() {
    onError(null);
    pasteImage().catch((e) => onError(e instanceof Error ? e.message : 'Could not paste the picture.'));
  }

  // Pictures pasted straight into the message box (PasteBox).
  function pasted(uris: string[]) {
    onError(uris.length ? null : 'Could not read the pasted picture.');
    if (uris.length) add(uris.map((uri) => ({ uri, mimeType: 'image/jpeg' })));
  }

  function scan() {
    onError(null);
    scanDocument().catch((e) => onError(e instanceof Error ? e.message : 'Could not scan the document.'));
  }

  function files() {
    onError(null);
    chooseFiles().catch((e) => onError(e instanceof Error ? e.message : 'Could not open your files.'));
  }

  // The choices in the attach menu.
  function library() {
    onError(null);
    pickFromLibrary().catch((e) => onError(e instanceof Error ? e.message : 'Could not open your photos.'));
  }

  function camera() {
    onError(null);
    takePhoto().catch((e) => onError(e instanceof Error ? e.message : 'Could not open the camera.'));
  }

  function videos() {
    onError(null);
    pickVideos().catch((e) => onError(e instanceof Error ? e.message : 'Could not open your videos.'));
  }

  function record() {
    onError(null);
    takeVideo().catch((e) => onError(e instanceof Error ? e.message : 'Could not open the camera.'));
  }

  const ready = photos.filter((p) => p.status === 'ready' && p.storageId);
  return {
    photos,
    library,
    camera,
    videos,
    record,
    scan,
    files,
    paste,
    pasted,
    remove,
    clear: () => setPhotos([]),
    full: photos.length >= MAX_PHOTOS,
    uploading: photos.some((p) => p.status === 'uploading'),
    failed: photos.some((p) => p.status === 'failed'),
    storageIds: ready.filter((p) => p.kind === 'photo').map((p) => p.storageId as string),
    documents: ready.filter((p) => p.kind === 'file').map((p): SentDocument => ({ storageId: p.storageId!, name: p.name! })),
    sentVideos: ready.filter((p) => p.kind === 'video').map((p): SentVideo => ({ chunks: [p.storageId as string], name: 'video.mp4' })),
  };
}
