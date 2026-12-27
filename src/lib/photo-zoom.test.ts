import { test } from 'node:test';
import assert from 'node:assert/strict';
import { fitPhoto, maxPhotoZoom } from './photo-zoom.ts';

const screen = { width: 440, height: 956 };

test('a photo fits the screen in its own shape', () => {
  assert.deepEqual(fitPhoto({ width: 1760, height: 880 }, screen), { width: 440, height: 220 });
  assert.deepEqual(fitPhoto({ width: 1000, height: 9560 }, screen), { width: 100, height: 956 });
  // Smaller than the screen still fills it one way.
  assert.deepEqual(fitPhoto({ width: 44, height: 44 }, screen), { width: 440, height: 440 });
});

test('an unloaded or empty photo takes the screen and does not zoom', () => {
  for (const photo of [undefined, { width: 0, height: 0 }, { width: 100, height: 0 }, { width: NaN, height: 10 }]) {
    assert.deepEqual(fitPhoto(photo, screen), screen);
    assert.equal(maxPhotoZoom(photo, screen, 3), 1);
  }
});

test('every photo zooms at least 4 times', () => {
  assert.equal(maxPhotoZoom({ width: 1320, height: 562 }, screen, 3), 4);
  assert.equal(maxPhotoZoom({ width: 60, height: 60 }, screen, 3), 4);
});

test('a long screenshot zooms past the width of the screen', () => {
  const long = { width: 1320, height: 14340 };
  const zoom = maxPhotoZoom(long, screen, 3);
  assert.equal(Math.round(zoom), 10);
  assert.ok(fitPhoto(long, screen).width * zoom > screen.width);
});
