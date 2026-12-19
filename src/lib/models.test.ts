import { test } from 'node:test';
import assert from 'node:assert/strict';
import { effortLevels, effortTitle, modelTitle, pillLabel, threadSetup } from './models.ts';
import type { PhoneAccount, RunnerRow, ThreadRow } from './api.ts';

const account: PhoneAccount = {
  runnerId: 'r1',
  id: 'work',
  provider: 'claude',
  title: 'me@example.com',
  models: [
    { id: 'opus', model: 'claude-opus-5-5', title: 'Opus 5.5', effortLevels: ['low', 'medium', 'high'], defaultEffort: 'medium' },
    { id: 'haiku', title: 'Haiku 5.5' },
  ],
};
const runner = { runnerId: 'r1', name: 'Mac', version: '1', lastSeenAt: '', draining: false, usagePools: [{ id: 'p1', title: 'all', accountIds: ['work'] }] } as RunnerRow;
const thread = { threadId: 't', runnerId: 'r1', accountId: 'work', poolId: 'p1', model: 'opus' } as ThreadRow;

test('model names read the way the Mac shows them', () => {
  assert.equal(modelTitle('claude-opus-5-5'), 'Opus 5.5');
  assert.equal(modelTitle('claude-sonnet-5-5-20261001'), 'Sonnet 5.5');
  assert.equal(modelTitle('opus'), 'Opus');
  assert.equal(modelTitle('gpt-5-codex'), 'GPT-5-Codex');
  assert.equal(modelTitle(undefined), 'Default');
  assert.equal(effortTitle('xhigh'), 'Extra high');
});

test('a model takes its own effort levels, or none when only others list them', () => {
  assert.deepEqual(effortLevels('opus', account.models!, 'claude'), ['low', 'medium', 'high']);
  assert.deepEqual(effortLevels('haiku', account.models!, 'claude'), []);
  assert.deepEqual(effortLevels('opus', [], 'claude'), ['low', 'medium', 'high', 'xhigh', 'max']);
});

test('the pill names the pool, the model and the effort', () => {
  const setup = threadSetup(thread, runner, [account, { ...account, runnerId: 'r2', id: 'other' }]);
  assert.equal(setup.logins.length, 1);
  assert.equal(pillLabel(thread, setup), 'all · Opus 5.5 · Medium');
});

test('a thread with no pool names its login, and an effort the model lacks is left out', () => {
  const t = { ...thread, poolId: undefined, model: 'haiku', effort: 'high' } as ThreadRow;
  assert.equal(pillLabel(t, threadSetup(t, runner, [account])), 'me · Haiku 5.5');
});
