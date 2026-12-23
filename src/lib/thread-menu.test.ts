import { test } from 'node:test';
import assert from 'node:assert/strict';
import { costLabel, hibernateChoices, moveChoices, moveIsNoop, moveRequest, shareLink, shortFolder, UNTIL_NEEDED } from './thread-menu.ts';

test('hibernate picks are in the future and end with no end date', () => {
  const now = new Date(2026, 11, 18, 23, 30);
  const picks = hibernateChoices(now);
  assert.equal(picks.length, 4);
  assert.equal(new Date(picks[0].until).getTime() - now.getTime(), 2 * 3600_000);
  const tomorrow = new Date(picks[1].until);
  assert.deepEqual([tomorrow.getDate(), tomorrow.getHours()], [19, 9]);
  assert.equal(new Date(picks[2].until).getDate(), 25);
  assert.equal(picks[3].until, UNTIL_NEEDED);
});

test('a share link uses the backend site', () => {
  assert.equal(shareLink('https://happy-otter-123.convex.cloud', 'aB-_9'), 'https://happy-otter-123.convex.site/s/aB-_9');
  assert.equal(shareLink('https://happy-otter-123.convex.cloud', 'x', 'https://tb.example.com/'), 'https://tb.example.com/s/x');
  assert.equal(shareLink('https://self.hosted.example', 'x'), undefined);
  assert.equal(shareLink('https://happy-otter-123.convex.cloud', undefined), undefined);
});

test('cost and folder labels', () => {
  assert.equal(costLabel(1.618), '$1.62 so far');
  assert.equal(costLabel(0), undefined);
  assert.equal(shortFolder('/Users/wayne/Documents/sites/emaily3d'), '…/sites/emaily3d');
  assert.equal(shortFolder('/tmp'), '/tmp');
});

test('move picks list the Mac\'s live projects and leave the others', () => {
  const projects = [
    { id: 'p_b', title: 'Bearbot', runnerId: 'r1', archived: false },
    { id: 'p_a', title: 'Abstract', runnerId: 'r1', archived: false },
    { id: 'p_old', title: 'Old', runnerId: 'r1', archived: true },
    { id: 'p_x', title: 'Other Mac', runnerId: 'r2', archived: false },
  ];
  const picks = moveChoices(projects, 'r1', ['p_a']);
  assert.deepEqual(picks.map((p) => p.label), ['Abstract', 'Bearbot', 'No project']);
  assert.deepEqual(picks.map((p) => Boolean(p.current)), [true, false, false]);
  assert.equal(moveIsNoop(picks[0], ['p_a']), true);
  assert.equal(moveIsNoop(picks[1], ['p_a']), false);
  assert.deepEqual(JSON.parse(moveRequest('t1', picks[1]).split('\n')[1]), { threadId: 't1', join: 'p_b', leave: ['p_a'] });
  assert.deepEqual(JSON.parse(moveRequest('t1', picks[2]).split('\n')[1]), { threadId: 't1', leave: ['p_a'] });
  assert.deepEqual(moveChoices(projects, 'r1', []).map((p) => p.label), ['Abstract', 'Bearbot']);
});
