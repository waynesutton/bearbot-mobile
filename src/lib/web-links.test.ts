import { test } from 'node:test';
import assert from 'node:assert/strict';
import { splitLinks, webAddress } from './web-links.ts';

const links = (text: string) => splitLinks(text).filter((p) => p.href).map((p) => p.href);

test('addresses link with or without https', () => {
  assert.deepEqual(splitLinks('see bear.waynesutton.ai/a/repos, then https://x.dev/a.'), [
    { text: 'see ' },
    { text: 'bear.waynesutton.ai/a/repos', href: 'https://bear.waynesutton.ai/a/repos' },
    { text: ', then ' },
    { text: 'https://x.dev/a', href: 'https://x.dev/a' },
    { text: '.' },
  ]);
  assert.deepEqual(links('(convex.dev) and github.com/a/b?c=1#d'), ['https://convex.dev', 'https://github.com/a/b?c=1#d']);
  assert.deepEqual(links('bun.sh/docs'), ['https://bun.sh/docs']);
  assert.deepEqual(links('http://localhost:3000/x'), ['http://localhost:3000/x']);
});

test('files, code, emails and app names stay plain', () => {
  for (const text of [
    'package.json', 'Node.js', 'console.log(x)', 'src/app/index.tsx', 'build.sh', 'user.me', 'version 3.5.0',
    'wayne@convex.dev', '@convex.dev/x', 'com.waynesutton.app', 'Safari.app', 'build/bear.app', '~/sites/waynesutton.ai/src',
    '*.convex.cloud', 'convex.config.ts', 'client.ai()', 'e.g. this', 'done.Then',
  ]) assert.deepEqual(splitLinks(text), [{ text }], text);
});

// These froze the app in Hermes. Node reads them fast either way, so this checks the answer, not the speed.
test('long names stay plain, and long addresses still link', () => {
  const name = 'a-long-file-name-with-many-words-and-hyphens-in-it';
  for (const text of [`[${name}.md]`, `${name}.png`, `${'a'.repeat(60)}.zzz`, `${'ab-'.repeat(40)}.md`]) {
    assert.deepEqual(splitLinks(text), [{ text }], text);
    assert.equal(webAddress(text), undefined, text);
  }
  assert.deepEqual(links(`open ${name}.example.com/a now`), [`https://${name}.example.com/a`]);
  assert.deepEqual(links('a--b.dev and x1-2.my-site.co.uk'), ['https://a--b.dev', 'https://x1-2.my-site.co.uk']);
  // A hyphen can't start or end a part of an address.
  assert.deepEqual(links('-a.dev a-.dev'), []);
});

test('no words are lost or changed', () => {
  const text = 'a x.dev, b.\nhttps://y.dev/z! c "z.com" d…';
  assert.equal(splitLinks(text).map((p) => p.text).join(''), text);
});

test('a whole address, and nothing more', () => {
  assert.equal(webAddress('bear.waynesutton.ai/a/repos'), 'https://bear.waynesutton.ai/a/repos');
  assert.equal(webAddress('https://x.dev'), 'https://x.dev');
  for (const value of ['curl https://x.dev', 'npm test', 'javascript:x.dev', 'thread:abc', '']) assert.equal(webAddress(value), undefined, value);
});
