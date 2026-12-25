import { test } from 'node:test';
import assert from 'node:assert/strict';
import { parseInline, parseMarkdown, plainPreview, replyText } from './markdown.ts';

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
  assert.deepEqual(parseInline('see https://x.dev/a.'), [{ text: 'see ' }, { text: 'https://x.dev/a', href: 'https://x.dev/a' }, { text: '.' }]);
});

test('addresses link inside code and bold, and without https', () => {
  const href = 'https://bear.waynesutton.ai/a/repos';
  assert.deepEqual(parseInline("`bear.waynesutton.ai/a/repos` isn't live"), [{ text: 'bear.waynesutton.ai/a/repos', code: true, href }, { text: " isn't live" }]);
  assert.deepEqual(parseInline('**[Repos](https://bear.waynesutton.ai/a/repos)**'), [{ text: 'Repos', href, bold: true }]);
  assert.deepEqual(parseInline('**Live at `bear.waynesutton.ai/a/repos`**'), [{ text: 'Live at ', bold: true }, { text: 'bear.waynesutton.ai/a/repos', code: true, href, bold: true }]);
  assert.deepEqual(parseInline('[Repos](bear.waynesutton.ai/a/repos)'), [{ text: 'Repos', href }]);
  assert.deepEqual(parseInline('at bear.waynesutton.ai/a/repos.'), [{ text: 'at ' }, { text: 'bear.waynesutton.ai/a/repos', href }, { text: '.' }]);
  assert.deepEqual(parseInline('`npm test` and `researchagent`'), [{ text: 'npm test', code: true }, { text: ' and ' }, { text: 'researchagent', code: true }]);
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

test('Print cards read the id from the info string or body, including legacy pages', () => {
  for (const source of ['```print pg_a1\n```', '```page\n pg_a1\n```', '~~~print\npg_a1\n~~~']) {
    assert.deepEqual(parseMarkdown(source), [{ type: 'print', id: 'pg_a1' }]);
  }
  assert.equal(parseMarkdown('```print\npg_../bad\n```')[0].type, 'code');
});

test('Markdown paths are data and web links keep opening on the web', () => {
  assert.deepEqual(parseInline('[Plan](file:///Users/me/a%20b.MD#intro)'), [{ text: 'Plan', file: '/Users/me/a b.MD' }]);
  assert.deepEqual(parseInline('`docs/readme.markdown:8`'), [{ text: 'docs/readme.markdown:8', file: 'docs/readme.markdown', code: true }]);
  assert.deepEqual(parseInline('[Plan](https://example.org/a.md)'), [{ text: 'Plan', href: 'https://example.org/a.md' }]);
  for (const href of ['javascript:x.md', 'work:a.md', 'bad%ZZ.md', 'x%0a.md']) {
    assert.deepEqual(parseInline('[x](' + href + ')'), [{ text: 'x' }]);
  }
});

test('bare Markdown paths stay tappable before punctuation', () => {
  assert.equal(parseInline('Open docs/Plan.MD.').find(span => span.file)?.file, 'docs/Plan.MD');
  assert.equal(parseInline('README.md')[0].file, 'README.md');
});

test('a picture on its own line is a block, and one mid-sentence is a span', () => {
  assert.deepEqual(parseMarkdown('Here:\n\n![The header](/tmp/shot one.png)\n\nDone'), [
    { type: 'para', spans: [{ text: 'Here:' }] },
    { type: 'image', alt: 'The header', src: '/tmp/shot one.png' },
    { type: 'para', spans: [{ text: 'Done' }] },
  ]);
  assert.deepEqual(parseMarkdown('![x](</tmp/a b.png> "title")'), [{ type: 'image', alt: 'x', src: '/tmp/a b.png' }]);
  assert.deepEqual(parseInline('see ![shot](/tmp/a.png) and [docs](https://x.dev)'), [
    { text: 'see ' },
    { text: 'shot', image: '/tmp/a.png' },
    { text: ' and ' },
    { text: 'docs', href: 'https://x.dev' },
  ]);
});

test('selection and whole reply copy retain links, list levels and code whitespace', () => {
  const source = '# Plan\n\n**Read** [this](https://example.com/docs) and https://example.com.\n\n- one\n  - two\n\n```js\nif (ok) {\n  go();\n}\n```';
  assert.equal(replyText(parseMarkdown(source)),
    'Plan\n\nRead this (https://example.com/docs) and https://example.com.\n\n• one\n  • two\n\nif (ok) {\n  go();\n}');
});

test('copy excludes embedded source and local picture paths', () => {
  assert.equal(replyText(parseMarkdown('```html\n<body>hidden</body>\n```\n\n![Map](/tmp/map.png)\n\n```print pg_test\n```')), 'Map');
  assert.equal(replyText(parseMarkdown('---\n\n![](/tmp/map.png)')), '');
});
