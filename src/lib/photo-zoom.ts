// How big a photo sits on the full screen viewer, and how far you can pinch into it.
// Kept free of React so node can test it.

export type Size = { width: number; height: number };

// Far enough to read one panel of a wide strip of screenshots.
const LEAST_MAX_ZOOM = 4;
// Past two screen pixels for each of the photo's own, there's no more detail to see.
const PAST_FULL_DETAIL = 2;

// The largest the photo can be with all of it on screen. Until its shape is known, the whole screen.
export function fitPhoto(photo: Size | undefined, screen: Size): Size {
  if (!photo || !(photo.width > 0) || !(photo.height > 0)) return screen;
  const scale = Math.min(screen.width / photo.width, screen.height / photo.height);
  return { width: photo.width * scale, height: photo.height * scale };
}

// A long screenshot is a thin strip once it fits, so it needs to zoom further than a photo does.
// No zoom until the photo is in, so a pinch on the empty screen can't throw off where it lands.
export function maxPhotoZoom(photo: Size | undefined, screen: Size, pixelRatio: number): number {
  if (!photo || !(photo.width > 0) || !(photo.height > 0)) return 1;
  const fullDetail = photo.width / (fitPhoto(photo, screen).width * pixelRatio);
  return Math.max(LEAST_MAX_ZOOM, fullDetail * PAST_FULL_DETAIL);
}
