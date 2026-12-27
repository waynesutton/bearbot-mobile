import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PublishedPrint } from './api.ts';
import { privatePrintUrl, privatePrintLinks, privateLinkRequest, findPrint, groupPrints, madeOn, readPrintRequest } from './prints.ts';

const print = (id: string, runnerId?: string): PublishedPrint =>
  ({ id, slug: `${id}-${runnerId}`, title: id, summary: '', version: 1, kind: 'doc', ...(runnerId ? { runnerId } : {}) });
const runners = [{ runnerId: 'mini', name: 'Mac mini' }, { runnerId: 'book', name: 'MacBook' }];

test('a card opens its own runner\'s Print when two share an id', () => {
  const both = [print('pg_plan', 'book'), print('pg_plan', 'mini')];
  assert.equal(findPrint(both, 'pg_plan', 'mini')?.runnerId, 'mini');
  assert.equal(findPrint(both, 'pg_plan', 'book')?.runnerId, 'book');
  assert.equal(findPrint(both, 'pg_plan', 'cloud'), undefined);
  assert.equal(findPrint(both, 'pg_plan'), undefined);
});

test('a lone match still opens after its thread moves, and on an older backend', () => {
  assert.equal(findPrint([print('pg_plan', 'mini')], 'pg_plan', 'book')?.runnerId, 'mini');
  assert.equal(findPrint([print('pg_plan')], 'pg_plan', 'mini')?.id, 'pg_plan');
  assert.equal(findPrint(undefined, 'pg_plan', 'mini'), undefined);
});

test('Prints group by runner, with runners that left last', () => {
  const groups = groupPrints([print('a', 'gone'), print('b', 'book'), print('c', 'mini'), print('d', 'book')], runners);
  assert.deepEqual(groups.map((g) => [g.title, g.data.map((p) => p.id)]), [
    ['Mac mini', ['c']], ['MacBook', ['b', 'd']], ['Another runner', ['a']],
  ]);
});

test('an older backend that names no runner gives one plain group', () => {
  assert.deepEqual(groupPrints([print('a'), print('b')], runners).map((g) => [g.title, g.data.length]), [['Published', 2]]);
  assert.equal(madeOn(print('a'), runners), undefined);
});

test('a Print says who made it, once the runners have loaded', () => {
  assert.equal(madeOn(print('a', 'book'), runners), 'MacBook');
  assert.equal(madeOn(print('a', 'gone'), runners), 'Another runner');
  assert.equal(madeOn(print('a', 'book'), undefined), undefined);
});

test('a request to read a private Print names its runner', () => {
  assert.match(readPrintRequest('pg_a', 'MacBook'), /^Read Print pg_a on MacBook /);
  assert.match(readPrintRequest('pg_a'), /on my Mac /);
});

test('private names and links open only on the paired HTTPS site', () => {
  const site = 'https://example.org';
  for (const value of [' brief-1 ', '/a/brief-1', site + '/a/brief-1']) {
    assert.equal(privatePrintUrl(site + '/', value), site + '/a/brief-1');
  }
  for (const value of ['auth', 'data', 'card', 'access-request', 'access-status', 'a'.repeat(32), 'ab', 'a'.repeat(41), 'abc-', '../abc', 'https://other.org/a/brief', site + '/a/brief?token=x', 'javascript:alert(1)']) {
    assert.equal(privatePrintUrl(site, value), undefined);
  }
  assert.equal(privatePrintUrl('http://example.org', 'brief'), undefined);
});

test('a private card uses the latest explicitly labeled assistant link', () => {
  const links = privatePrintLinks([
    { role: 'user', text: '[pg_a](https://example.org/a/user)' },
    { role: 'assistant', text: '[pg_a](https://example.org/a/new) [pg_b](https://example.org/a/other)' },
    { role: 'assistant', text: '[pg_a](https://example.org/a/old)' },
  ]);
  assert.equal(links.get('pg_a'), 'https://example.org/a/new');
  assert.equal(links.get('pg_b'), 'https://example.org/a/other');
  assert.match(privateLinkRequest('pg_a'), /private: true.*Never publish.*pg_a/);
});
