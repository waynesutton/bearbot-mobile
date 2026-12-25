import assert from 'node:assert/strict';
import { test } from 'node:test';
import { recentMessages } from './recent-messages.ts';

const reply = { seq: 2, role: 'assistant' as const, text: 'Ready', at: '' };
const tool = { seq: 3, role: 'tool' as const };

test('the latest reply displays without fetching older history or rendering tool output', async () => {
  const result = await recentMessages(async (limit, before) => {
    assert.equal(limit, 8);
    assert.equal(before, undefined);
    return { messages: [reply, tool], hasMore: true };
  });
  assert.deepEqual(result, [reply]);
});

test('a tool-only page continues before its oldest row', async () => {
  const calls: number[][] = [];
  const result = await recentMessages(async (limit, before) => {
    calls.push([limit, before ?? 0]);
    return before ? { messages: [reply], hasMore: false } : { messages: [tool], hasMore: true };
  });
  assert.deepEqual(calls, [[8, 0], [80, 3]]);
  assert.deepEqual(result, [reply]);
});

test('distinguish empty history from an incomplete page with no cursor', async () => {
  assert.deepEqual(await recentMessages(async () => ({ messages: [], hasMore: false })), []);
  await assert.rejects(recentMessages(async () => ({ messages: [], hasMore: true })));
});
