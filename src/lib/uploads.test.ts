import { test } from 'node:test';
import assert from 'node:assert/strict';
import { clipLength, uploadError, withMediaMarkers, withoutVideoPaths } from './uploads.ts';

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
