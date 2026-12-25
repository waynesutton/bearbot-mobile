// Attachment uploads for a message, the same flow the Threadbear iPhone and Android
// apps use: phone:imageUploadUrl gives a one-use link, the file is POSTed to
// it, and the storage ID it answers with goes to phone:send.

// The backend's limits (convex/phone.ts MAX_COMMAND_IMAGES and PHONE_UPLOADS.maxBytes).
// All attachments share both.
export const MAX_PHOTOS = 6;
export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;
// The longest clip the camera records. A minute fits in 10 MB at 720p.
export const MAX_RECORD_SECONDS = 60;

export type UploadKind = 'photo' | 'video' | 'file';
export type SentDocument = { name: string; storageId: string };

// Files providers sometimes label Markdown as plain text or generic data.
// Keep active formats like SVG and HTML as download-only bytes.
export function pickedFile(asset: { name: string; uri: string; size?: number }) {
  const { name, uri } = asset;
  const ext = name.split('.').pop()?.toLowerCase();
  const images = new Map([
    ['png', 'image/png'], ['jpeg', 'image/jpeg'], ['jpg', 'image/jpeg'],
    ['heic', 'image/heic'], ['heif', 'image/heif'], ['gif', 'image/gif'], ['webp', 'image/webp'],
  ]);
  const mimeType = images.get(ext ?? '');
  if (!name.includes('.') || (!mimeType && !['md', 'markdown', 'pdf', 'svg', 'html', 'htm'].includes(ext ?? ''))) {
    throw new Error(`Choose a picture, Markdown, PDF, SVG or HTML file instead of ${name}.`);
  }
  if (asset.size !== undefined && asset.size > MAX_UPLOAD_BYTES) throw new Error(`${name} is over 10 MB.`);
  return { name, uri, mimeType: mimeType ?? 'application/octet-stream', type: mimeType ? 'photo' : 'file' };
}

// A video in a message (phone:send, API 114). Ours always fit in one file.
export type SentVideo = { chunks: string[]; name?: string };

// The backend places each photo where its [Picture N] marker sits in the text.
// When the words don't mention them, the markers go at the end, so the agent
// still sees every photo in order.
// Videos work the same way, with [Video N].
export function withMediaMarkers(text: string, photos: number, videos = 0, documents = 0): string {
  const trimmed = text.trim();
  const markers = [...markersFor('Picture', trimmed, photos), ...markersFor('Video', trimmed, videos), ...markersFor('File', trimmed, documents)].join(' ');
  return [trimmed, markers].filter(Boolean).join('\n\n');
}

function markersFor(word: string, text: string, count: number): string[] {
  if (new RegExp(`\\[${word} [1-9]\\d{0,2}\\]`).test(text)) return [];
  return Array.from({ length: count }, (_, i) => `[${word} ${i + 1}]`);
}

// The Mac swaps each [Video N] for where it saved the file. In your own message
// that long path reads as the marker again.
export function withoutVideoPaths(text: string): string {
  let n = 0;
  return text
    .replace(/`\/[^\x60\n]*\/media\/([a-zA-Z0-9_-]+)-[a-f0-9-]{36}\.(md|markdown|pdf|svg|html?)`/gi, '[$1.$2]')
    .replace(/`\/[^`\n]*\/media\/[^`\n/]+\.(?:mp4|mov)`/gi, () => `[Video ${++n}]`);
}

// A clip's length on its tile: 0:08, 1:05.
export function clipLength(seconds: number): string {
  const total = Math.max(0, Math.round(seconds));
  return `${Math.floor(total / 60)}:${String(total % 60).padStart(2, '0')}`;
}

// A short reason for a failed upload, from the upload route's status code.
export function uploadError(status: number, kind: UploadKind = 'photo'): string {
  if (status === 413) return `That ${kind} is over 10 MB.`;
  if (status === 415 && kind === 'file') return 'The server could not read that file.';
  if (status === 415) return 'That file is not a picture the server can read.';
  if (status === 429) return `Too many ${kind}s for now. Try again later.`;
  return `Could not upload the ${kind}.`;
}

// Uploads one attachment and returns its storage ID. `getUploadUrl` asks the
// backend for a fresh one-use link.
export async function uploadMedia(getUploadUrl: () => Promise<string>, uri: string, mimeType: string, kind: UploadKind = 'photo'): Promise<string> {
  const file = await fetch(uri);
  const blob = await file.blob();
  if (blob.size > MAX_UPLOAD_BYTES) throw new Error(uploadError(413, kind));
  const url = await getUploadUrl();
  const res = await fetch(url, { method: 'POST', headers: { 'Content-Type': mimeType }, body: blob });
  if (!res.ok) throw new Error(uploadError(res.status, kind));
  const answer = (await res.json()) as { storageId?: unknown };
  if (typeof answer.storageId !== 'string') throw new Error(uploadError(0, kind));
  return answer.storageId;
}
