import { test } from 'node:test';
import assert from 'node:assert/strict';
import { DEFAULT_HEADER, HEADER_IDS, MAX_HEADER, addIcon, hiddenIcons, isDefaultHeader, moveIcon, parseHeader, removeIcon } from './header-icons.ts';

test('nothing saved, or junk, gives the default header', () => {
  for (const raw of [null, '', '{', '{}', '"inbox"', 'null']) assert.deepEqual(parseHeader(raw), [...DEFAULT_HEADER]);
  assert.equal(isDefaultHeader(parseHeader(null)), true);
});

test('a saved order survives a round trip', () => {
  const saved = ['menu', 'tasks', 'home'];
  assert.deepEqual(parseHeader(JSON.stringify(saved)), saved);
});

test('saved lists lose unknown and repeated icons, and always keep the menu', () => {
  assert.deepEqual(parseHeader('["tasks","gone","tasks",3]'), ['tasks', 'menu']);
  assert.deepEqual(parseHeader('[]'), ['menu']);
  const all = parseHeader(JSON.stringify(HEADER_IDS));
  assert.equal(all.length, MAX_HEADER);
  const late = parseHeader(JSON.stringify([...HEADER_IDS.filter(id => id !== 'menu'), 'menu']));
  assert.equal(late.length, MAX_HEADER);
  assert.equal(late.at(-1), 'menu');
});

test('adding goes before a menu at the end, and stops when full', () => {
  const full = addIcon([...DEFAULT_HEADER], 'archive');
  assert.deepEqual(full.slice(-2), ['archive', 'menu']);
  assert.equal(addIcon(full, 'prints'), full);
  assert.deepEqual(addIcon(['menu', 'home'], 'inbox'), ['menu', 'home', 'inbox']);
});

test('removing hides an icon, but not the menu', () => {
  const next = removeIcon([...DEFAULT_HEADER], 'stars');
  assert.ok(hiddenIcons(next).includes('stars'));
  assert.ok(removeIcon(['menu'], 'menu').includes('menu'));
});

test('moving swaps neighbours and stops at the ends', () => {
  assert.deepEqual(moveIcon(['home', 'inbox', 'menu'], 'inbox', -1), ['inbox', 'home', 'menu']);
  assert.deepEqual(moveIcon(['home', 'menu'], 'home', -1), ['home', 'menu']);
  assert.deepEqual(moveIcon(['home', 'menu'], 'menu', 1), ['home', 'menu']);
});
