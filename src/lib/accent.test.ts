import assert from 'node:assert/strict';
import { test } from 'node:test';
import { colorName, contrast, inkOn, NO_COLORS, parseColors, parseHex, pickColor, SWATCHES, visibleOn, withAppColor, withProjectColor, type Hex } from './accent.ts';

const LIGHT: Hex = '#FFFFFF';
const DARK: Hex = '#282C34';

test('reads the ways people write a hex color', () => {
  assert.equal(parseHex(' #ff6b35 '), '#FF6B35');
  assert.equal(parseHex('ff6b35'), '#FF6B35');
  assert.equal(parseHex('#f63'), '#FF6633');
  for (const bad of ['', '#ff6b3', 'orange', '#gggggg', null, 7]) assert.equal(parseHex(bad), undefined);
});

test('a project color wins over the app color, and reset falls back', () => {
  let colors = withAppColor(NO_COLORS, '#2472E0');
  assert.equal(pickColor(colors, ['mac:a']), '#2472E0');
  colors = withProjectColor(colors, 'mac:a', '#C55218');
  assert.equal(pickColor(colors, ['mac:a']), '#C55218');
  assert.equal(pickColor(colors, ['mac:b']), '#2472E0');
  assert.equal(pickColor(colors), '#2472E0');
  // Resetting the app color leaves the project alone, and the other way round.
  assert.equal(pickColor(withAppColor(colors, undefined), ['mac:a']), '#C55218');
  assert.equal(pickColor(withAppColor(colors, undefined), ['mac:b']), undefined);
  assert.equal(pickColor(withProjectColor(colors, 'mac:a', undefined), ['mac:a']), '#2472E0');
});

test('a thread in several projects takes the first color it finds', () => {
  const colors = withProjectColor(NO_COLORS, 'mac:b', '#C55218');
  assert.equal(pickColor(colors, ['mac:a', 'mac:b']), '#C55218');
});

test('saved colors survive a round trip, and bad ones are dropped', () => {
  const colors = withProjectColor(withAppColor(NO_COLORS, '#2472E0'), 'mac:a', '#C55218');
  assert.deepEqual(parseColors(JSON.stringify(colors)), colors);
  assert.deepEqual(parseColors(null), NO_COLORS);
  assert.deepEqual(parseColors('null'), NO_COLORS);
  assert.deepEqual(parseColors('{nope'), NO_COLORS);
  assert.deepEqual(parseColors('{"app":"red","projects":{"mac:a":"#C55218","mac:b":4}}'), { projects: { 'mac:a': '#C55218' } });
});

test('every swatch takes white words and shows on both backgrounds unchanged', () => {
  for (const { name, hex } of SWATCHES) {
    assert.equal(inkOn(hex), '#FFFFFF', name);
    assert.ok(contrast(hex, LIGHT) >= 4.5, name);
    assert.ok(contrast(hex, DARK) >= 3, name);
    assert.equal(visibleOn(hex, LIGHT), hex);
    assert.equal(visibleOn(hex, DARK), hex);
    assert.equal(colorName(hex), name);
  }
});

test('any custom color keeps readable words and a visible button', () => {
  for (const hex of ['#FFFFFF', '#000000', '#FFFF00', '#282C34', '#777777', '#00FF00'] as Hex[]) {
    for (const background of [LIGHT, DARK]) {
      const fill = visibleOn(hex, background);
      assert.ok(contrast(fill, background) >= 1.5, `${hex} on ${background}`);
      assert.ok(contrast(fill, inkOn(fill)) >= 4.4, `words on ${fill}`);
    }
  }
});
