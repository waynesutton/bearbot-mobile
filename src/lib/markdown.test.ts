import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseInline, parseMarkdown, plainPreview } from './markdown.ts';

test('plain text is one paragraph', () => {
  assert.deepEqual(parseMarkdown('hello there'), [{ type: 'para', spans: [{ text: 'hello there' }] }]);
});

test('bold, code, italic and links', () => {
  assert.deepEqual(parseInline('a **b** `c` *d* [e](https://x.dev) f'), [
    { text: 'a ' },
    { text: 'b', bold: true },
    { text: ' ' },
    { text: 'c', code: true },
    { text: ' ' },
    { text: 'd', italic: true },
    { text: ' ' },
    { text: 'e', href: 'https://x.dev' },
    { text: ' f' },
  ]);
});

test('a link that is not a web page shows as its words', () => {
  assert.deepEqual(parseInline('[tests pass](work:npm test)'), [{ text: 'tests pass' }]);
  assert.deepEqual(parseInline('[its thread](thread:abc)'), [{ text: 'its thread' }]);
});

test('a bare web address becomes a link', () => {
  assert.deepEqual(parseInline('see https://x.dev/a.'), [{ text: 'see ' }, { text: 'https://x.dev/a.', href: 'https://x.dev/a.' }]);
});

test('stars with spaces around them are not italic', () => {
  assert.deepEqual(parseInline('2 * 3 * 4'), [{ text: '2 * 3 * 4' }]);
});

test('headings, lists, rules and quotes', () => {
  const blocks = parseMarkdown('## What changed\n- one\n  - nested\n2. two\n\n---\n> said\n> twice');
  assert.deepEqual(
    blocks.map((b) => b.type),
    ['heading', 'item', 'item', 'item', 'rule', 'quote'],
  );
  assert.deepEqual(blocks[1], { type: 'item', marker: '•', depth: 0, spans: [{ text: 'one' }] });
  assert.deepEqual(blocks[2], { type: 'item', marker: '•', depth: 1, spans: [{ text: 'nested' }] });
  assert.deepEqual(blocks[3], { type: 'item', marker: '2.', depth: 0, spans: [{ text: 'two' }] });
});

test('a code fence keeps its text as it is', () => {
  assert.deepEqual(parseMarkdown('before\n```ts\nconst a = **1**;\n```\nafter'), [
    { type: 'para', spans: [{ text: 'before' }] },
    { type: 'code', lang: 'ts', text: 'const a = **1**;' },
    { type: 'para', spans: [{ text: 'after' }] },
  ]);
});

test('an unclosed fence runs to the end', () => {
  assert.deepEqual(parseMarkdown('```\nstill typing'), [{ type: 'code', lang: '', text: 'still typing' }]);
});

test('a preview is plain words', () => {
  assert.equal(plainPreview("let's go. **Big** idea\n## 10 ways\n- `one`\n```js\ncode\n```"), "let's go. Big idea 10 ways one");
});
