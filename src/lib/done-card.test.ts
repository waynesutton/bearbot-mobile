import assert from 'node:assert/strict';
import { test } from 'node:test';
import type { ThreadMessage, ThreadRow } from './api.ts';
import { cardHibernateChoices, endText, followUpMessage, isDone, linkWords, orderedEnds, toggleFollowUp } from './done-card.ts';
import { UNTIL_NEEDED } from './thread-menu.ts';

const row = (over: Partial<ThreadRow> = {}): ThreadRow => ({
  threadId: 't', runnerId: 'r', title: 'T', status: 'idle', needsYou: false, unread: false, preview: '',
  lastActivityAt: '', lastActivityMs: 0, view: 'inbox', ...over,
});
const said = (role: ThreadMessage['role']): ThreadMessage => ({ seq: 1, role, text: 'x', at: '' });

test('a finished turn that needs nothing is done, archived or not', () => {
  assert.equal(isDone(row(), said('assistant')), true);
  assert.equal(isDone(row({ waitState: 'done' }), said('assistant')), true);
  assert.equal(isDone(row({ archivedAt: 'x', waitState: 'archived' }), said('assistant')), true);
  assert.equal(isDone(row({ asks: [{ action: 'Ship it?', ticked: true }] }), said('assistant')), true);
});

test('a thread still working, failed or waiting on you is not done', () => {
  for (const over of [
    { status: 'running' }, { status: 'error' }, { needsYou: true }, { working: 'Reading' }, { waitState: 'job' },
    { pendingApproval: {} }, { waitingForNetwork: { since: '' } }, { asks: [{ action: 'Ship it?' }] },
  ] as Partial<ThreadRow>[]) assert.equal(isDone(row(over), said('assistant')), false, JSON.stringify(over));
  assert.equal(isDone(row(), said('user')), false);
  assert.equal(isDone(row(), undefined), false);
});

test('open ends come before booked ones, and a booked one says when', () => {
  const booked = { kind: 'scheduled', text: 'check the deploy', at: '2026-12-21T17:00:00.000Z' };
  const open = { kind: 'unmerged', text: 'PR 4 is open' };
  assert.deepEqual(orderedEnds([booked, open]), [open, booked]);
  assert.deepEqual(orderedEnds(undefined), []);
  assert.match(endText(booked), /21.*: check the deploy$/);
  assert.equal(endText(open), 'PR 4 is open');
  assert.equal(endText({ ...booked, at: 'soon' }), 'check the deploy');
});

test('follow-ups tick several, or one at a time, and untick', () => {
  assert.deepEqual(toggleFollowUp([2], 0, false), [0, 2]);
  assert.deepEqual(toggleFollowUp([0, 2], 0, false), [2]);
  assert.deepEqual(toggleFollowUp([2], 0, true), [0]);
  assert.deepEqual(toggleFollowUp([0], 0, true), []);
});

test('one follow-up is sent as it is, several as a list', () => {
  assert.equal(followUpMessage(['Ship it', 'Test it'], [1]), 'Test it');
  assert.equal(followUpMessage(['Ship it', 'Test it'], [0, 1]), '- Ship it\n- Test it');
  assert.equal(linkWords('Merge [PR 4](https://x.y/4) now'), 'Merge PR 4 now');
});

test('the card offers three wake times, in the future', () => {
  const now = new Date('2026-12-20T18:00:00.000Z');
  const picks = cardHibernateChoices(now);
  assert.deepEqual(picks.map((p) => p.label), ['2 hours', 'Tomorrow', 'Until needed']);
  assert.equal(picks[0].until, '2026-12-20T20:00:00.000Z');
  assert.ok(Date.parse(picks[1].until) > now.getTime());
  assert.equal(picks[2].until, UNTIL_NEEDED);
});
