import { test } from 'node:test';
import assert from 'node:assert/strict';
import { uploadError, withPictureMarkers } from './uploads.ts';

test('leaves text alone with no photos', () => {
  assert.equal(withPictureMarkers('  hello  ', 0), 'hello');
});

test('adds markers after the words', () => {
  assert.equal(withPictureMarkers('look at these', 2), 'look at these\n\n[Picture 1] [Picture 2]');
});

test('sends markers alone when there are no words', () => {
  assert.equal(withPictureMarkers('   ', 1), '[Picture 1]');
});

test('keeps markers the user typed', () => {
  assert.equal(withPictureMarkers('see [Picture 1] here', 1), 'see [Picture 1] here');
});

test('names the common upload failures', () => {
  assert.match(uploadError(413), /10 MB/);
  assert.match(uploadError(429), /Too many/);
  assert.equal(uploadError(500), 'Could not upload the photo.');
});
