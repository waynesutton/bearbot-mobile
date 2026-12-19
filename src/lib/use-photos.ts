// Photos for the next message, shared by the thread composer and the new thread
// screen. Each photo uploads as soon as it's picked, so sending never waits on it.
import { useRef, useState } from 'react';
import { ActionSheetIOS } from 'react-native';
import { useMutation } from 'convex/react';
import type { ImagePickerAsset } from 'expo-image-picker';
import { phoneDiscardImage, phoneImageUploadUrl } from './api';
import { loadPicker } from './picker';
import { haptic } from './motion';
import { MAX_PHOTOS, uploadPhoto } from './uploads';
import type { TrayPhoto } from '../components/PhotoTray';

export function usePhotos(token: string, onError: (message: string | null) => void) {
  const getUploadUrl = useMutation(phoneImageUploadUrl);
  const discardImage = useMutation(phoneDiscardImage);
  const [photos, setPhotos] = useState<TrayPhoto[]>([]);
  const nextKey = useRef(0);
  // Photos removed while still uploading: their upload is taken back when it finishes.
  const removed = useRef(new Set<string>());

  function add(assets: ImagePickerAsset[]) {
    const room = MAX_PHOTOS - photos.length;
    const added: TrayPhoto[] = assets.slice(0, room).map((a) => ({
      key: String(nextKey.current++),
      uri: a.uri,
      mimeType: a.mimeType ?? 'image/jpeg',
      status: 'uploading',
    }));
    if (assets.length > room) onError(`A message can carry ${MAX_PHOTOS} photos at most.`);
    setPhotos((prev) => [...prev, ...added]);
    for (const p of added) {
      uploadPhoto(() => getUploadUrl({ token }), p.uri, p.mimeType)
        .then((storageId) => {
          if (removed.current.has(p.key)) {
            discardImage({ token, storageId }).catch(() => {});
            return;
          }
          setPhotos((prev) => prev.map((x) => (x.key === p.key ? { ...x, status: 'ready', storageId } : x)));
        })
        .catch((e) => {
          haptic.error();
          setPhotos((prev) => prev.map((x) => (x.key === p.key ? { ...x, status: 'failed' } : x)));
          onError(e instanceof Error ? e.message : 'Could not upload the photo.');
        });
    }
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

  function choose() {
    onError(null);
    ActionSheetIOS.showActionSheetWithOptions({ options: ['Cancel', 'Photo library', 'Take photo'], cancelButtonIndex: 0 }, (index) => {
      if (index === 1) pickFromLibrary().catch((e) => onError(e instanceof Error ? e.message : 'Could not open your photos.'));
      if (index === 2) takePhoto().catch((e) => onError(e instanceof Error ? e.message : 'Could not open the camera.'));
    });
  }

  const ready = photos.filter((p) => p.status === 'ready' && p.storageId);
  return {
    photos,
    choose,
    remove,
    clear: () => setPhotos([]),
    full: photos.length >= MAX_PHOTOS,
    uploading: photos.some((p) => p.status === 'uploading'),
    failed: photos.some((p) => p.status === 'failed'),
    storageIds: ready.map((p) => p.storageId as string),
  };
}
