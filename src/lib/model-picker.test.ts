import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  activeColumn, activeProvider, ALL_MODELS, applyChange, applyToDraft, createArgs, effortOf, loginLine, loginName, loginRows, modelSections, newThreadContext, pickLogin, pickLoginChange, pickModel,
  pillLabel, poolTabs, providersIn, rememberPick, resetTime, STARRED, starredRows, threadContext, toggleStar, UNPOOLED,
} from './model-picker.ts';
import type { PhoneAccount, RunnerRow, ThreadRow } from './api.ts';

const NOW = new Date(2026, 11, 19, 9, 0).getTime();
const left = (five: number, week: number, weekEnds = NOW + 3 * 86_400_000) => ({
  windows: [
    { kind: 'five_hour', title: '5 hour', remainingPercent: five },
    { kind: 'weekly', title: 'Week', remainingPercent: week, resetsAt: new Date(weekEnds).toISOString() },
  ],
});
const claudeModels = [
  { id: 'opus', model: 'claude-opus-5-5', title: 'Opus 5.5', effortLevels: ['low', 'medium', 'high', 'max'], defaultEffort: 'medium' },
  { id: 'haiku', title: 'Haiku 5.5' },
  { id: 'claude-opus-4-1', title: 'Opus 4.1', effortLevels: ['low'] },
];
const codexModels = [
  { id: 'gpt-6.3', title: 'GPT-6.3', description: 'Most capable', effortLevels: ['low', 'high', 'ultra'] },
  { id: 'gpt-6.2', title: 'GPT-6.2', effortLevels: ['low', 'high'] },
];
const login = (id: string, provider: string, more: Partial<PhoneAccount> = {}): PhoneAccount => ({
  runnerId: 'r1', id, provider, title: id, email: `me@${id}.com`, models: provider === 'codex' ? codexModels : claudeModels, ...more,
});
const work = login('work', 'claude', { usage: left(90, 60), defaultModel: 'opus' });
const home = login('home', 'claude', { usage: left(80, 98, NOW + 86_400_000), defaultModel: 'opus' });
const codex = login('codex', 'codex', { usage: left(88, 95), defaultModel: 'gpt-6.3' });
const solo = login('solo', 'claude');
const accounts = [work, home, codex, solo, login('other', 'claude', { runnerId: 'r2' })];
const runner = {
  runnerId: 'r1', name: 'Mac', version: '1', lastSeenAt: '', draining: false,
  usagePools: [{ id: 'kept', title: 'Client', accountIds: ['work'], folderKept: true }, { id: 'all', title: 'all', accountIds: ['work', 'home', 'codex'] }, { id: 'cx', title: 'codexsw', accountIds: ['codex'] }],
} as RunnerRow;
const fresh = (draft = {}, last = {}) => newThreadContext(draft, runner, accounts, last, NOW);

test('a new thread starts on an open pool, the login whose week ends first, and its default model', () => {
  const ctx = fresh();
  assert.equal(ctx.poolId, 'all');
  assert.equal(ctx.accountId, 'home');
  assert.equal(pillLabel(ctx), 'all · Opus 5.5 · Medium');
  assert.deepEqual(createArgs(ctx), { poolId: 'all', provider: 'claude' });
});

test('the last picks on any device carry over, when they still fit', () => {
  const ctx = fresh({}, { poolId: 'all', poolProviders: { all: 'codex' }, models: { codex: 'gpt-6.2' }, efforts: { codex: 'ultra' } });
  assert.equal(ctx.provider, 'codex');
  assert.equal(ctx.model, 'gpt-6.2');
  // 6.2 has no ultra.
  assert.equal(ctx.effort, undefined);
  assert.equal(fresh({}, { models: { claude: 'gone' } }).model, undefined);
});

test('picking a model in another pool moves the new thread there, and is what gets sent', () => {
  const ctx = fresh();
  const change = pickModel(ctx, 'cx', 'codex', 'gpt-6.3')!;
  const draft = applyToDraft(ctx, {}, change, NOW);
  const next = fresh(draft);
  assert.deepEqual(createArgs(next), { poolId: 'cx', provider: 'codex', model: 'gpt-6.3' });
  const tuned = fresh(applyToDraft(next, draft, { effort: 'ultra' }, NOW));
  assert.equal(pillLabel(tuned), 'codexsw · GPT-6.3 · Ultra');
  // A model without that effort drops it.
  assert.equal(fresh(applyToDraft(tuned, { ...draft, effort: 'ultra' }, pickModel(tuned, 'cx', 'codex', 'gpt-6.2')!, NOW)).effort, undefined);
});

test('a picked login is pinned, and keeps the model on the same provider', () => {
  const ctx = fresh({ model: 'haiku' });
  const pinned = fresh(applyToDraft(ctx, { model: 'haiku' }, pickLoginChange(ctx, 'all', 'work')!, NOW));
  assert.deepEqual(createArgs(pinned), { accountId: 'work', model: 'haiku' });
  assert.deepEqual(pickLoginChange(pinned, 'all', undefined), { poolId: 'all' });
  assert.equal(pickLoginChange(ctx, 'all', undefined), undefined);
});

test('a login in no pool has its own tab', () => {
  const ctx = fresh();
  assert.deepEqual(poolTabs(ctx).map((t) => [t.title, t.count, t.room]), [['Client', 1, '60%'], ['all', 3, '88%'], ['codexsw', 1, '88%'], ['No pool', 1, undefined]]);
  assert.deepEqual(pickModel(ctx, UNPOOLED, 'claude', 'haiku'), { accountId: 'solo', model: 'haiku' });
  assert.equal(activeColumn(fresh({ accountId: 'solo' }), null), UNPOOLED);
});

test('a pool only warns when all its logins run low', () => {
  const low = login('a', 'claude', { usage: left(10, 50) });
  const out = login('b', 'claude', { signedOut: true });
  const tabs = (list: PhoneAccount[]) => poolTabs({ pools: [{ id: 'p', title: 'p', accountIds: list.map((a) => a.id) }], accounts: list, accountId: '', provider: 'claude' })[0].badge;
  assert.deepEqual(tabs([low, out]), { words: '10%', stop: false });
  assert.deepEqual(tabs([out]), { words: 'Limit', stop: true });
  assert.equal(tabs([low, work]), undefined);
});

test('a login with no room is passed over', () => {
  const full = login('full', 'claude', { usage: { ...left(0, 50), blocked: true } });
  assert.equal(pickLogin({ id: 'p', title: 'p', accountIds: ['full', 'work'] }, [full, work], 'claude', NOW, 'full'), 'work');
});

test('models list the chosen one, the default, and older ones last; search covers every provider', () => {
  const ctx = fresh({ model: 'haiku' });
  const [{ rows }] = modelSections(ctx, 'all', 'claude', '');
  assert.deepEqual(rows.map((r) => [r.id, r.isDefault, r.isSelected, r.isOlder]), [['opus', true, false, false], ['haiku', false, true, false], ['claude-opus-4-1', false, false, true]]);
  assert.deepEqual(modelSections(ctx, 'all', 'claude', 'CAPABLE').map((s) => [s.title, s.rows.length]), [['Codex', 1]]);
  assert.deepEqual(providersIn(ctx, 'all'), ['claude', 'codex']);
});

test('stars show per pool in their own order, and open the picker when the model is one', () => {
  const ctx = fresh();
  const stars = toggleStar(toggleStar([], 'codex', 'gpt-6.2'), 'claude', 'opus');
  assert.deepEqual(starredRows(ctx, 'all', stars).map((s) => s.row.id), ['gpt-6.2', 'opus']);
  assert.deepEqual(starredRows(ctx, 'cx', stars).map((s) => s.row.id), ['gpt-6.2']);
  assert.equal(activeProvider(ctx, 'all', null, stars), STARRED);
  assert.equal(activeProvider(ctx, 'all', null, []), undefined);
  assert.deepEqual(toggleStar(stars, 'claude', 'opus'), ['codex:gpt-6.2']);
});

test('a pool that sets its model ignores earlier picks', () => {
  const locked = { ...runner, usagePools: [{ id: 'all', title: 'all', accountIds: ['work'], lockModels: true, defaultModels: { claude: 'haiku' } }] };
  const ctx = newThreadContext({ model: 'opus' }, locked, accounts, { models: { claude: 'opus' } }, NOW);
  assert.equal(pillLabel(ctx), 'all · Haiku 5.5');
});

test('an open thread shows a pick at once, and the change has only what moved', () => {
  const thread = { threadId: 't', runnerId: 'r1', accountId: 'work', poolId: 'all', provider: 'claude', modelInUse: 'claude-opus-5-5', effort: 'max' } as ThreadRow;
  const ctx = threadContext(thread, runner, accounts);
  assert.equal(pillLabel(ctx), 'all · Opus 5.5 · Max');
  const same = pickModel(ctx, 'all', 'claude', 'haiku')!;
  assert.deepEqual(same, { model: 'haiku' });
  assert.equal(pillLabel(applyChange(ctx, same, NOW)), 'all · Haiku 5.5');
  const moved = applyChange(ctx, pickModel(ctx, 'cx', 'codex', 'gpt-6.3')!, NOW);
  assert.deepEqual([moved.poolId, moved.accountId, moved.provider, effortOf(moved)], ['cx', 'codex', 'codex', undefined]);
});

test('logins read as on the Mac', () => {
  const ctx = fresh();
  assert.deepEqual(loginLine(ctx), { primary: 'Login: Auto', detail: '(home for now)' });
  assert.deepEqual(loginLine(fresh({ accountId: 'solo' })), { primary: 'Login: solo', detail: '(not in a pool)' });
  const rows = loginRows(ctx, 'all', 'claude', NOW);
  assert.deepEqual(rows.map((r) => [r.title, r.words, r.isSelected]), [['Auto', undefined, true], ['work', '60%', false], ['home', '80%', false], ['Codex', '88%', false]]);
  assert.equal(rows[1].subtitle, '5h 90% · week 60%, resets Tue 9 am');
  assert.equal(loginName('a', [login('a', 'claude', { email: 'x@b.com' }), login('c', 'claude', { email: 'y@b.com' })]), 'x');
  assert.equal(resetTime(new Date(2026, 11, 20, 15, 40).getTime(), NOW), 'tomorrow 3:40 pm');
});

test('a pick is remembered for the next new thread, but not a pool kept for a folder', () => {
  const ctx = fresh();
  const change = pickModel(ctx, 'cx', 'codex', 'gpt-6.3')!;
  assert.deepEqual(rememberPick({ models: { claude: 'opus' } }, applyChange(ctx, change, NOW), change), { poolId: 'cx', poolProviders: { cx: 'codex' }, models: { claude: 'opus', codex: 'gpt-6.3' } });
  const kept = pickModel(ctx, 'kept', 'claude', 'haiku')!;
  assert.equal(rememberPick({ poolId: 'all' }, applyChange(ctx, kept, NOW), kept).poolId, 'all');
});

test('Starred opens even when the current model is not a favorite', () => {
  const ctx = fresh();
  const stars = ['codex:gpt-6.2'];
  assert.equal(activeProvider(ctx, 'all', null, stars), STARRED);
  assert.equal(activeProvider(ctx, 'all', ALL_MODELS, stars), undefined);
  assert.equal(activeProvider(ctx, 'all', 'claude', stars), 'claude');
});

test('a pool without matching favorites opens all available models', () => {
  const ctx = fresh();
  assert.equal(activeProvider(ctx, 'kept', null, ['codex:gpt-6.2']), undefined);
  assert.deepEqual(modelSections(ctx, 'all', undefined, '').map(s => s.provider).sort(), ['claude', 'codex']);
});
