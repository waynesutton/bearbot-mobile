import { test } from 'node:test';
import assert from 'node:assert/strict';
import { cutMarks, findIndex, findInProject, findRanges, findStops, fold, userParts } from './find.ts';

const index = findIndex([
  { seq: 1, role: 'user', text: 'Fix the paste box, see [Clipboard work](thread:abc-1)' },
  { seq: 4, role: 'assistant', text: '# Paste\n\nThe **paste** row works.\n\n- one\n- paste two\n\n```html\n<p>paste</p>\n```\n\n```sh\nnpm run paste\n```' },
]);

test('folding keeps every character in its place', () => {
  assert.equal(fold('Café “İt’s”\nOK'), 'cafe "it\'s" ok');
  const text = 'İstanbul ß 👩‍💻 É';
  assert.equal(fold(text).length, text.length);
});

test('stops go from the newest passage back, and skip sketches', () => {
  // Blocks of the reply: heading, para, item, item, html, sh.
  assert.deepEqual(findStops(index, 'PASTE').stops, [
    { seq: 4, block: 5 }, { seq: 4, block: 3 }, { seq: 4, block: 1 }, { seq: 4, block: 0 }, { seq: 1, block: 0 },
  ]);
  assert.deepEqual(findStops(index, '  ').stops, []);
  assert.deepEqual(findStops(index, 'nowhere').stops, []);
});

test('a phrase runs across bold, and loose words are the fallback', () => {
  assert.deepEqual(findStops(index, 'the paste row'), { terms: ['the paste row'], stops: [{ seq: 4, block: 1 }] });
  assert.deepEqual(findStops(index, 'works row'), { terms: ['works', 'row'], stops: [{ seq: 4, block: 1 }] });
});

test('thread links are found by the words they show', () => {
  assert.deepEqual(userParts('see [A b](thread:x1) now'), [{ text: 'see ' }, { text: '#A b', threadId: 'x1' }, { text: ' now' }]);
  assert.deepEqual(userParts('open x.dev/a now'), [{ text: 'open ' }, { text: 'x.dev/a', href: 'https://x.dev/a' }, { text: ' now' }]);
  assert.equal(findStops(index, '#clipboard work').stops.length, 1);
  assert.equal(findStops(index, 'abc-1').stops.length, 0);
});

test('marks are cut across the pieces of a passage', () => {
  const pieces = ['The ', 'paste', ' row'];
  const ranges = findRanges(pieces.join(''), ['e past', 'row']);
  assert.deepEqual(ranges, [[2, 8], [10, 13]]);
  assert.deepEqual(cutMarks(pieces[0], 0, ranges), [{ text: 'Th', hit: false }, { text: 'e ', hit: true }]);
  assert.deepEqual(cutMarks(pieces[1], 4, ranges), [{ text: 'past', hit: true }, { text: 'e', hit: false }]);
  assert.deepEqual(cutMarks(pieces[2], 9, ranges), [{ text: ' ', hit: false }, { text: 'row', hit: true }]);
  assert.deepEqual(cutMarks('plain', 0, []), [{ text: 'plain', hit: false }]);
  assert.deepEqual(findRanges('aaa', ['a']), [[0, 3]]);
});

test('find in a project keeps to that project and its Mac', () => {
  const t = (threadId: string, title: string, preview: string, runnerId = 'm', p = 'p1') => ({ threadId, title, preview, runnerId, projects: [{ id: p }] });
  const mine = [t('a', 'Paste images', ''), t('b', 'Colors', 'Fixed the **paste** box'), t('c', 'Other', '')];
  const searched = [t('c', 'Other', ''), t('a', 'Paste images', ''), t('d', 'Paste', '', 'm', 'p2'), t('e', 'Paste', '', 'm2')];
  assert.deepEqual(findInProject(mine, searched, { id: 'p1', runnerId: 'm' }, 'paste').map((x) => x.threadId), ['a', 'b', 'c']);
  assert.deepEqual(findInProject(mine, searched, { id: 'p1', runnerId: 'm' }, ' '), []);
});

test('prompt copy keeps line breaks and visible mentions without local media paths', () => {
  const parts = userParts('Check [Day hike](thread:abc-1)\n`/tmp/media/clip.mov` at https://example.com');
  assert.equal(parts.map((part) => part.text).join(''), 'Check #Day hike\n[Video 1] at https://example.com');
});
