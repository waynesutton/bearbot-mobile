import { test } from 'node:test';
import assert from 'node:assert/strict';
import { MENU_WIDTH, placeMenu } from './menu-place.ts';

const screen = { width: 440, height: 956, top: 62, bottom: 34 };

test('a button at the top right opens down from its own corner', () => {
  const p = placeMenu({ x: 388, y: 68, width: 36, height: 36 }, 400, screen);
  assert.deepEqual([p.left + MENU_WIDTH, p.top, p.origin], [424, 74, 'top right']);
});

test('a button at the bottom right opens up', () => {
  const p = placeMenu({ x: 372, y: 870, width: 52, height: 52 }, 110, screen);
  assert.equal(p.origin, 'bottom right');
  assert.equal(p.top + 110, 910);
});

test('a hold leaves the bot in view', () => {
  const low = placeMenu({ x: 150, y: 700, width: 140, height: 110 }, 330, screen, true);
  assert.equal(low.origin, 'bottom center');
  assert.ok(low.top + 330 <= 700);
  const high = placeMenu({ x: 10, y: 150, width: 140, height: 110 }, 330, screen, true);
  assert.deepEqual([high.left, high.top, high.origin], [12, 268, 'top left']);
});

test('a menu taller than the screen stays on it and scrolls', () => {
  const p = placeMenu({ x: 388, y: 68, width: 36, height: 36 }, 3000, screen);
  assert.equal(p.top, 74);
  assert.equal(p.top + p.maxHeight, 910);
});
