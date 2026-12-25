import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uploadMedia, pickedFile, clipLength, uploadError, withMediaMarkers, withoutVideoPaths } from './uploads.ts';

test('leaves text alone with no photos', () => {
  assert.equal(withMediaMarkers('  hello  ', 0), 'hello');
});

test('adds markers after the words', () => {
  assert.equal(withMediaMarkers('look at these', 2), 'look at these\n\n[Picture 1] [Picture 2]');
});

test('sends markers alone when there are no words', () => {
  assert.equal(withMediaMarkers('   ', 1), '[Picture 1]');
});

test('keeps markers the user typed', () => {
  assert.equal(withMediaMarkers('see [Picture 1] here', 1), 'see [Picture 1] here');
});

test('names the common upload failures', () => {
  assert.match(uploadError(413), /10 MB/);
  assert.match(uploadError(429), /Too many/);
  assert.equal(uploadError(500), 'Could not upload the photo.');
});

test('videos get their own markers, after the photos', () => {
  assert.equal(withMediaMarkers('look', 1, 2), 'look\n\n[Picture 1] [Video 1] [Video 2]');
  assert.equal(withMediaMarkers('', 0, 1), '[Video 1]');
  assert.equal(withMediaMarkers('see [Video 1]', 1, 1), 'see [Video 1]\n\n[Picture 1]');
});

test('a failed video says video', () => {
  assert.equal(uploadError(413, 'video'), 'That video is over 10 MB.');
  assert.equal(uploadError(500, 'video'), 'Could not upload the video.');
});

test('where the Mac saved a video reads as its marker', () => {
  assert.equal(withoutVideoPaths('look\n\n`/Users/a/.threadbear/threads/x/media/video-1a.mp4` `/b/media/clip.mov`'), 'look\n\n[Video 1] [Video 2]');
  assert.equal(withoutVideoPaths('run `/usr/bin/thing` on `clip.mp4`'), 'run `/usr/bin/thing` on `clip.mp4`');
});

test('a clip length is minutes and seconds', () => {
  assert.deepEqual([clipLength(7.6), clipLength(60), clipLength(125)], ['0:08', '1:00', '2:05']);
});

test('Choose file keeps document bytes separate from pictures even without a MIME type', () => {
  for (const ext of ['MD', 'markdown', 'pdf', 'SVG', 'html', 'htm']) {
    const name = 'my draft.' + ext;
    assert.deepEqual(pickedFile({ name, uri: 'cache' }), { name, uri: 'cache', type: 'file', mimeType: 'application/octet-stream' });
  }
  for (const ext of ['png', 'JPG', 'jpeg', 'heic', 'webp', 'gif']) {
    assert.equal(pickedFile({ name: 'pic.' + ext, uri: 'cache' }).type, 'photo');
  }
  assert.throws(() => pickedFile({ name: 'pic.jpg.exe', uri: 'cache' }), /Choose/);
  assert.throws(() => pickedFile({ name: 'big.pdf', uri: 'cache', size: 10485761 }), /10 MB/);
});

test('document-only and mixed sends have independent file markers', () => {
  assert.equal(withMediaMarkers('', 0, 0, 1), '[File 1]');
  assert.equal(withMediaMarkers('', 1, 1, 2), '[Picture 1] [Video 1] [File 1] [File 2]');
  assert.equal(withoutVideoPaths('`/a/media/notes-12345678-1234-1234-1234-123456789abc.md`'), '[notes.md]');
});

test('a document upload sends the original bytes and returns the storage ID', async (t) => {
  const bytes = Buffer.from([37, 80, 68, 70, 45, 0, 255]);
  const file = pickedFile({ name: 'test.pdf', uri: 'file:///test.pdf' });
  t.mock.method(globalThis, 'fetch', async (url: string, options?: RequestInit) => {
    if (url === file.uri) return new Response(bytes);
    assert.equal(url, 'https://upload.example/ticket');
    assert.equal(options?.method, 'POST');
    assert.equal(new Headers(options?.headers).get('content-type'), 'application/octet-stream');
    assert.deepEqual(Buffer.from(await (options?.body as Blob).arrayBuffer()), bytes);
    return Response.json({ storageId: 'saved' });
  });
  assert.equal(await uploadMedia(async () => 'https://upload.example/ticket', file.uri, file.mimeType, 'file'), 'saved');
});
