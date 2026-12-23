import { test } from 'node:test';
import assert from 'node:assert/strict';
import type { PublishedPrint } from './api.ts';
import { findPrint, groupPrints, madeOn, readPrintRequest } from './prints.ts';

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
