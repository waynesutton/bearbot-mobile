import { test } from 'node:test';
import assert from 'node:assert/strict';
import { defaultRunner, isOnline, startStatus, startTarget } from './runners.ts';
import type { RunnerRow } from './api.ts';

const now = Date.parse('2026-12-14T08:00:00Z');
const ago = (minutes: number) => new Date(now - minutes * 60_000).toISOString();
const mac = (runnerId: string, minutes: number, extra: Partial<RunnerRow> = {}): RunnerRow => ({
  runnerId,
  name: runnerId,
  version: '1',
  lastSeenAt: ago(minutes),
  draining: false,
  ...extra,
});

test('online means seen in the last 3 minutes', () => {
  assert.equal(isOnline(mac('a', 1), now), true);
  assert.equal(isOnline(mac('a', 5), now), false);
  assert.equal(isOnline({ lastSeenAt: 'nope' }, now), false);
});

test('picks the main Mac when it is online', () => {
  assert.equal(defaultRunner([mac('mini', 0), mac('pro', 1, { main: true })], now)?.runnerId, 'pro');
});

test('picks an online Mac over a sleeping main one', () => {
  assert.equal(defaultRunner([mac('pro', 60, { main: true }), mac('mini', 1)], now)?.runnerId, 'mini');
});

test('waits for the main Mac when all are asleep', () => {
  assert.equal(defaultRunner([mac('mini', 90), mac('pro', 60, { main: true })], now)?.runnerId, 'pro');
});

test('never picks a draining Mac', () => {
  assert.equal(defaultRunner([mac('old', 0, { draining: true, main: true })], now), undefined);
});

test('a saved start stays on the selected runner through disconnect and reconnect', () => {
  const other = mac('other', 0, { main: true });
  const target = mac('target', 0);
  const later = now + 180_000;
  assert.equal(startStatus(startTarget([other, target], 'target', later), later, false), 'Offline');
  assert.equal(startTarget([other], 'target', later), undefined);
  assert.equal(startTarget([other, { ...target, draining: true }], 'target', later), undefined);
  const back = { ...target, lastSeenAt: new Date(later).toISOString() };
  assert.equal(startStatus(startTarget([other, back], 'target', later), later, false), 'Queued');
  assert.equal(startStatus(target, later, true), 'Starting');
});
