// Photo uploads for a message, the same flow the Threadbear iPhone and Android
// apps use: phone:imageUploadUrl gives a one-use link, the photo is POSTed to
// it, and the storage ID it answers with goes to phone:send.

// The backend's limits (convex/phone.ts MAX_COMMAND_IMAGES and PHONE_UPLOADS.maxBytes).
export const MAX_PHOTOS = 6;
export const MAX_PHOTO_BYTES = 10 * 1024 * 1024;

const MARKER = /\[Picture [1-9]\d{0,2}\]/;

// The backend places each photo where its [Picture N] marker sits in the text.
// When the words don't mention them, the markers go at the end, so the agent
// still sees every photo in order.
export function withPictureMarkers(text: string, count: number): string {
  const trimmed = text.trim();
  if (count === 0 || MARKER.test(trimmed)) return trimmed;
  const markers = Array.from({ length: count }, (_, i) => `[Picture ${i + 1}]`).join(' ');
  return trimmed ? `${trimmed}\n\n${markers}` : markers;
}

// A short reason for a failed upload, from the upload route's status code.
export function uploadError(status: number): string {
  if (status === 413) return 'That photo is over 10 MB.';
  if (status === 415) return 'That file is not a picture the server can read.';
  if (status === 429) return 'Too many photos for now. Try again later.';
  return 'Could not upload the photo.';
}

// Uploads one photo and returns its storage ID. `getUploadUrl` asks the
// backend for a fresh one-use link.
export async function uploadPhoto(getUploadUrl: () => Promise<string>, uri: string, mimeType: string): Promise<string> {
  const file = await fetch(uri);
  const blob = await file.blob();
  if (blob.size > MAX_PHOTO_BYTES) throw new Error(uploadError(413));
  const url = await getUploadUrl();
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': mimeType }, body: blob });
  if (!res.ok) throw new Error(uploadError(res.status));
  const answer = (await res.json()) as { storageId?: unknown };
  if (typeof answer.storageId !== 'string') throw new Error(uploadError(0));
  return answer.storageId;
}
