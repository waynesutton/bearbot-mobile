// What the model picker shows and what each tap does. A port of Threadbear's own
// iPhone picker (ios/ThreadbearKit/.../ModelPicker.swift), so pools, providers,
// models, effort and logins read the same here as there and on the Mac.
import type { LastPicker, PhoneAccount, RunnerRow, ThreadRow, UsagePool } from './api';
import { effortLevels, effortTitle, findChoice, modelTitle, type ModelChoice } from './models.ts';

// The tab for logins that are in no pool, and the Starred tab.
export const UNPOOLED = '@unpooled';
export const STARRED = '@starred';

// A login with less than this left (percent) is skipped, and under LOW it shows orange.
const FLOOR = 1;
const LOW = 25;

type UsageWindow = NonNullable<PhoneAccount['usage']>['windows'][number];
export type Badge = { words: string; stop: boolean };

// What was picked on the new thread screen. Empty until something is.
export type Draft = { poolId?: string; accountId?: string; provider?: string; model?: string; effort?: string };

export type PickerContext = {
  pools: UsagePool[];
  accounts: PhoneAccount[];
  defaults?: RunnerRow['defaults'];
  accountId: string;
  provider: string;
  poolId?: string;
  model?: string;
  modelInUse?: string;
  effort?: string;
  effortInUse?: string;
};

export type ModelRow = { id: string; model: string; title: string; subtitle?: string; isDefault: boolean; isSelected: boolean; isOlder: boolean };
export type ModelSection = { provider: string; title?: string; rows: ModelRow[] };
export type PoolTab = { id: string; title: string; count: number; room?: string; badge?: Badge };
export type LoginRow = { id: string; accountId?: string; provider?: string; title: string; subtitle?: string; room?: number; words?: string; badge?: Badge; isSelected: boolean };

// ---- Stars, kept as "<provider>:<model id>" and shared with the Mac.

export const starKey = (provider: string, id: string) => `${provider || 'claude'}:${id}`;

export function toggleStar(starred: string[], provider: string, id: string): string[] {
  const key = starKey(provider, id);
  return starred.includes(key) ? starred.filter((k) => k !== key) : [...starred, key];
}

// ---- Usage left

const percent = (value: number) => `${Math.floor(Math.max(0, value))}%`;
const isBlocked = (a: PhoneAccount) => Boolean(a.usage?.blocked || a.signedOut || a.planEnded);
const mainWindows = (a: PhoneAccount) => ['five_hour', 'weekly'].map((kind) => a.usage?.windows.find((w) => w.kind === kind)).filter((w): w is UsageWindow => Boolean(w));

// Percent left on the tighter of the 5 hour and weekly windows. Undefined when it isn't known.
function roomOf(a: PhoneAccount): number | undefined {
  const left = mainWindows(a).map((w) => w.remainingPercent);
  return left.length ? Math.min(...left) : undefined;
}

const hasRoom = (a: PhoneAccount) => !isBlocked(a) && (roomOf(a) ?? 100) >= FLOOR;

function loginBadge(a: PhoneAccount): Badge | undefined {
  if (a.planEnded) return { words: 'Plan ended', stop: true };
  if (a.signedOut) return { words: 'Signed out', stop: true };
  if (!hasRoom(a)) return { words: 'Limit', stop: true };
  const left = roomOf(a);
  return left !== undefined && left < LOW ? { words: percent(left), stop: false } : undefined;
}

function bestRoom(logins: PhoneAccount[]): number | undefined {
  const known = logins.map((a) => (isBlocked(a) ? 0 : roomOf(a))).filter((n): n is number => n !== undefined);
  return known.length ? Math.max(...known) : undefined;
}

// A group only warns when every login in it is running out.
function groupBadge(logins: PhoneAccount[]): Badge | undefined {
  if (!logins.length) return undefined;
  if (logins.every(isBlocked)) return { words: 'Limit', stop: true };
  const best = bestRoom(logins);
  const allLow = logins.every((a) => isBlocked(a) || (roomOf(a) ?? 100) < LOW);
  return allLow && best !== undefined ? { words: percent(best), stop: false } : undefined;
}

// "now", "3:40 pm", "tomorrow 1 pm", "Thu 1 pm", "12 Nov".
export function resetTime(at: number, now: number): string {
  if (at <= now) return 'now';
  const date = new Date(at);
  const today = new Date(now);
  const hour = date.getHours();
  const minute = date.getMinutes();
  const clock = `${hour % 12 || 12}${minute ? `:${String(minute).padStart(2, '0')}` : ''} ${hour < 12 ? 'am' : 'pm'}`;
  const midnight = (d: Date) => new Date(d.getFullYear(), d.getMonth(), d.getDate()).getTime();
  // Rounded, as a day the clocks change isn't 24 hours.
  const days = Math.round((midnight(date) - midnight(today)) / 86_400_000);
  if (days === 0) return clock;
  if (days === 1) return `tomorrow ${clock}`;
  if (days < 7) return `${['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][date.getDay()]} ${clock}`;
  return `${date.getDate()} ${['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'][date.getMonth()]}`;
}

function usageLine(a: PhoneAccount, now: number): string | undefined {
  if (a.planEnded) return 'Plan ended';
  if (a.signedOut) return 'Signed out';
  const main = mainWindows(a);
  const reset = (windows: UsageWindow[]) => {
    const times = windows.map((w) => Date.parse(w.resetsAt ?? '')).filter((t) => !Number.isNaN(t));
    return times.length ? `, resets ${resetTime(Math.min(...times), now)}` : '';
  };
  if (a.usage?.blocked) return `Limit reached${reset(main.filter((w) => w.remainingPercent < 1)) || reset(main)}`;
  if (!main.length) return undefined;
  const tightest = main.reduce((best, w) => (w.remainingPercent < best.remainingPercent ? w : best));
  return main.map((w) => `${w.kind === 'weekly' ? 'week' : '5h'} ${percent(w.remainingPercent)}`).join(' · ') + reset([tightest]);
}

// ---- Names

export function providerTitle(id: string): string {
  if (!id) return 'Claude';
  return id === 'opencode' ? 'OpenCode' : id[0].toUpperCase() + id.slice(1);
}

function displayName(a: PhoneAccount): string {
  return a.email || a.title.replace(/^Codex · /, '') || a.id;
}

// "acme" for alex@acme.io, or as much more as tells it from the other logins.
export function loginName(id: string, accounts: PhoneAccount[]): string {
  const a = accounts.find((x) => x.id === id);
  if (!a) return id;
  const others = accounts.filter((x) => x.id !== id && x.provider === a.provider);
  const full = displayName(a);
  const local = (s: string) => s.split('@')[0];
  const domain = (s: string) => s.split('@')[1]?.split('.')[0];
  const twin = a.email && others.some((x) => x.email?.trim().toLowerCase() === a.email?.trim().toLowerCase());
  if (a.provider === 'codex') {
    if (twin) return a.note?.trim() || a.id;
    if (!others.length) return 'Codex';
    return `Codex ${others.some((x) => local(displayName(x)) === local(full)) ? full : local(full)}`;
  }
  if (!domain(full)) return full;
  if (!others.some((x) => domain(displayName(x)) === domain(full))) return domain(full)!;
  if (twin) return a.note?.trim() || a.id;
  return others.some((x) => local(displayName(x)) === local(full)) ? full : local(full);
}

// ---- Pools and logins

const unique = (list: string[]) => [...new Set(list)];

export function poolLogins(pool: UsagePool, accounts: PhoneAccount[], provider?: string): PhoneAccount[] {
  return pool.accountIds.map((id) => accounts.find((a) => a.id === id)).filter((a): a is PhoneAccount => Boolean(a && (!provider || a.provider === provider)));
}

function unpooledLogins(ctx: PickerContext, provider?: string): PhoneAccount[] {
  const pooled = new Set(ctx.pools.flatMap((p) => p.accountIds));
  return ctx.accounts.filter((a) => !pooled.has(a.id) && (!provider || a.provider === provider));
}

// The login a pool would use: the one whose week resets soonest, among those with room.
export function pickLogin(pool: UsagePool, accounts: PhoneAccount[], provider: string, now: number, current?: string): string | undefined {
  const own = poolLogins(pool, accounts, provider);
  const open = own.filter(hasRoom);
  if (current && open.some((a) => a.id === current)) return current;
  const weekEnds = (a: PhoneAccount) => {
    const at = Date.parse(a.usage?.windows.find((w) => w.kind === 'weekly')?.resetsAt ?? '');
    return at > now ? Math.round(at / 60_000) : Infinity;
  };
  const known = open.filter((a) => roomOf(a) !== undefined);
  const best = known.reduce<PhoneAccount | undefined>((have, a) => {
    if (!have) return a;
    const sooner = weekEnds(a) < weekEnds(have);
    return sooner || (weekEnds(a) === weekEnds(have) && roomOf(a)! > roomOf(have)!) ? a : have;
  }, undefined);
  return (best ?? open[0] ?? own[0])?.id;
}

function pickUnpooled(ctx: PickerContext, provider: string): string | undefined {
  const own = unpooledLogins(ctx, provider);
  const open = own.filter(hasRoom);
  const known = open.filter((a) => roomOf(a) !== undefined).sort((a, b) => roomOf(b)! - roomOf(a)!);
  return (known[0] ?? open[0] ?? own[0])?.id;
}

const poolById = (ctx: PickerContext, id: string | undefined) => ctx.pools.find((p) => p.id === id);
const accountOf = (ctx: PickerContext) => ctx.accounts.find((a) => a.id === ctx.accountId);
const isUnpooledPin = (ctx: PickerContext) =>
  ctx.pools.length > 0 && !poolById(ctx, ctx.poolId) && Boolean(accountOf(ctx)) && !ctx.pools.some((p) => p.accountIds.includes(ctx.accountId));

// ---- Where the picker starts from

export function threadContext(thread: ThreadRow, runner: RunnerRow | undefined, accounts: PhoneAccount[]): PickerContext {
  const mine = accounts.filter((a) => a.runnerId === thread.runnerId);
  return {
    pools: runner?.usagePools ?? [],
    accounts: mine,
    defaults: runner?.defaults,
    accountId: thread.accountId ?? '',
    provider: thread.provider || mine.find((a) => a.id === thread.accountId)?.provider || 'claude',
    poolId: thread.poolId,
    model: thread.model,
    modelInUse: thread.modelInUse,
    effort: thread.effort,
    effortInUse: thread.effortInUse,
  };
}

// A new thread: what's picked here, then what was last picked on any device, then the Mac's defaults.
export function newThreadContext(draft: Draft, runner: RunnerRow | undefined, accounts: PhoneAccount[], last: LastPicker | undefined, now: number): PickerContext {
  const mine = accounts.filter((a) => a.runnerId === runner?.runnerId);
  const pools = runner?.usagePools ?? [];
  const defaults = runner?.defaults;
  const pinned = mine.find((a) => a.id === draft.accountId);
  const base = { pools, accounts: mine, defaults };

  let ctx: PickerContext;
  if (pinned) {
    ctx = { ...base, accountId: pinned.id, provider: pinned.provider };
  } else if (pools.length) {
    // A pool kept for certain folders is never the automatic choice while another exists.
    const open = pools.filter((p) => !p.folderKept);
    const pool =
      pools.find((p) => p.id === draft.poolId) ??
      open.find((p) => p.id === last?.poolId) ??
      open.find((p) => p.id === defaults?.poolId) ??
      open[0] ??
      pools.find((p) => p.id === defaults?.poolId) ??
      pools[0];
    const offered = unique(poolLogins(pool, mine).map((a) => a.provider));
    const wanted = [draft.provider, last?.poolProviders?.[pool.id], mine.find((a) => a.id === defaults?.accountId)?.provider, offered[0]];
    const provider = wanted.find((p) => p && (!offered.length || offered.includes(p))) ?? 'claude';
    const accountId = pickLogin(pool, mine, provider, now, defaults?.accountId) ?? defaults?.accountId ?? '';
    ctx = { ...base, poolId: pool.id, accountId, provider };
  } else {
    const account = mine.find((a) => a.id === defaults?.accountId) ?? mine[0];
    ctx = { ...base, accountId: account?.id ?? '', provider: account?.provider ?? 'claude' };
  }

  // A pool that sets its own model ignores what was picked before.
  const locked = isLocked(ctx, ctx.poolId);
  const choices = choicesOf(ctx);
  const fits = (model: string | undefined) => (model && !locked && (!choices.length || findChoice(model, choices)) ? model : undefined);
  ctx.model = fits(draft.model) ?? fits(last?.models?.[ctx.provider]);
  const levels = effortsOf(ctx);
  ctx.effort = [draft.effort, last?.efforts?.[ctx.provider]].find((e) => e && levels.includes(e));
  return ctx;
}

// What phone:create gets: exactly what the pill says.
export function createArgs(ctx: PickerContext): Draft {
  return {
    ...(ctx.poolId ? { poolId: ctx.poolId, provider: ctx.provider } : ctx.accountId ? { accountId: ctx.accountId } : {}),
    ...(ctx.model ? { model: ctx.model } : {}),
    ...(ctx.effort ? { effort: ctx.effort } : {}),
  };
}

// ---- Model and effort in force

function choicesOf(ctx: PickerContext): ModelChoice[] {
  const pool = poolById(ctx, ctx.poolId);
  const lists = [accountOf(ctx), ...(pool ? poolLogins(pool, ctx.accounts, ctx.provider) : []), ...ctx.accounts.filter((a) => a.provider === ctx.provider)];
  return lists.find((a) => a?.models?.length)?.models ?? [];
}

const defaultFor = (ctx: PickerContext, pool: UsagePool | undefined, provider: string) => pool?.defaultModels?.[provider] || ctx.defaults?.models?.[provider] || undefined;

function defaultModel(ctx: PickerContext): string | undefined {
  // With no model set, what the thread runs on is its default.
  const inUse = ctx.model ? undefined : ctx.modelInUse;
  return inUse || defaultFor(ctx, poolById(ctx, ctx.poolId), ctx.provider) || accountOf(ctx)?.defaultModel || undefined;
}

export const modelOf = (ctx: PickerContext) => ctx.model || defaultModel(ctx);
export const effortsOf = (ctx: PickerContext) => effortLevels(modelOf(ctx), choicesOf(ctx), ctx.provider);

export function effortOf(ctx: PickerContext): string | undefined {
  const set =
    ctx.effort ||
    ctx.effortInUse ||
    poolById(ctx, ctx.poolId)?.defaultEfforts?.[ctx.provider] ||
    ctx.defaults?.efforts?.[ctx.provider] ||
    accountOf(ctx)?.defaultEffort ||
    findChoice(modelOf(ctx), choicesOf(ctx))?.defaultEffort;
  return set && effortsOf(ctx).includes(set) ? set : undefined;
}

// "all · Opus 5.5 · High": the pool or login, the model, then the effort.
export function pillLabel(ctx: PickerContext): string {
  const who = ctx.pools.length ? (poolById(ctx, ctx.poolId)?.title ?? (accountOf(ctx) ? loginName(ctx.accountId, ctx.accounts) : undefined)) : undefined;
  const model = modelOf(ctx);
  const title = model ? (findChoice(model, choicesOf(ctx))?.title ?? modelTitle(model)) : 'Default model';
  return [who, title, effortTitle(effortOf(ctx))].filter(Boolean).join(' · ');
}

// ---- The tabs. A column is a pool's id, or UNPOOLED.

export function poolTabs(ctx: PickerContext): PoolTab[] {
  if (!ctx.pools.length) return [];
  const tab = (id: string, title: string, logins: PhoneAccount[]): PoolTab => {
    const badge = groupBadge(logins);
    const room = bestRoom(logins);
    return { id, title, count: logins.length, room: badge?.words ?? (room === undefined ? undefined : percent(room)), badge };
  };
  const loose = unpooledLogins(ctx);
  return [...ctx.pools.map((p) => tab(p.id, p.title, poolLogins(p, ctx.accounts))), ...(loose.length ? [tab(UNPOOLED, 'No pool', loose)] : [])];
}

export function activeColumn(ctx: PickerContext, picked: string | null): string {
  if (picked && poolTabs(ctx).some((t) => t.id === picked)) return picked;
  if (poolById(ctx, ctx.poolId)) return ctx.poolId!;
  if (isUnpooledPin(ctx)) return UNPOOLED;
  return (ctx.pools.find((p) => p.accountIds.includes(ctx.accountId)) ?? ctx.pools[0])?.id ?? UNPOOLED;
}

function loginsIn(ctx: PickerContext, column: string, provider?: string): PhoneAccount[] {
  const pool = poolById(ctx, column);
  return pool ? poolLogins(pool, ctx.accounts, provider) : unpooledLogins(ctx, provider);
}

export function providersIn(ctx: PickerContext, column: string): string[] {
  const found = unique(loginsIn(ctx, column).map((a) => a.provider));
  if (poolById(ctx, column)) return found;
  // Claude, Codex, then the rest as they come.
  const rank = (p: string) => (p === 'claude' ? 0 : p === 'codex' ? 1 : 2);
  return found.sort((a, b) => rank(a) - rank(b));
}

// Opens on Starred when the model in force is starred, else on its provider.
export function activeProvider(ctx: PickerContext, column: string, picked: string | null, starred: string[]): string | undefined {
  const list = providersIn(ctx, column);
  if (picked === STARRED || (picked && list.includes(picked))) return picked;
  if (!picked && starredRows(ctx, column, starred).some((s) => s.row.isSelected)) return STARRED;
  return list.includes(ctx.provider) ? ctx.provider : list[0];
}

export const isLocked = (ctx: PickerContext, column: string | undefined) => Boolean(poolById(ctx, column)?.lockModels);

// ---- The models

// True when the thread's own pool or login is in this column.
function isHome(ctx: PickerContext, column: string): boolean {
  const pool = poolById(ctx, ctx.poolId);
  if (pool) return pool.id === column;
  return loginsIn(ctx, column).some((a) => a.id === ctx.accountId);
}

function rowsFor(ctx: PickerContext, column: string, provider: string, query: string): ModelRow[] {
  const own = isHome(ctx, column) && provider === ctx.provider;
  const logins = loginsIn(ctx, column, provider);
  const listing = logins.find((a) => a.models?.length) ?? logins[0];
  const offered = (own ? choicesOf(ctx) : listing?.models) ?? [];
  const byDefault = own ? defaultModel(ctx) : (defaultFor(ctx, poolById(ctx, column), provider) ?? listing?.defaultModel);
  const selected = own ? modelOf(ctx) : undefined;
  const matches = (c: ModelChoice, id: string | undefined) => Boolean(id) && (c.id === id || c.model === id);

  // A login that hasn't listed its models yet still offers the usual ones.
  const guesses = provider === 'claude' ? ['opus', 'sonnet', 'haiku'] : byDefault ? [byDefault] : [];
  const choices: ModelChoice[] = offered.length ? [...offered] : guesses.map((id) => ({ id, title: modelTitle(id) }));
  if (selected && !choices.some((c) => matches(c, selected))) choices.push({ id: selected, title: modelTitle(selected) });

  // Claude lists each family by its short name; the dated ones are older.
  const older = (c: ModelChoice) => provider === 'claude' && !/^[a-z]+$/i.test(c.id) && !matches(c, byDefault) && !matches(c, selected);
  const seen = new Set<string>();
  const rows = [...choices.filter((c) => !older(c)), ...choices.filter(older)].flatMap((c): ModelRow[] => {
    const model = c.model || c.id;
    if (seen.has(model)) return [];
    seen.add(model);
    return [{ id: c.id, model, title: c.title || c.id, subtitle: c.description || undefined, isDefault: matches(c, byDefault), isSelected: matches(c, selected), isOlder: older(c) }];
  });

  const needle = query.trim().toLowerCase();
  if (!needle) return rows;
  return rows.filter((r) => [r.title, r.id, r.model, r.subtitle].some((s) => s?.toLowerCase().includes(needle))).map((r) => ({ ...r, isOlder: false }));
}

// One provider's models, or with a search every provider's, the open one first.
export function modelSections(ctx: PickerContext, column: string, provider: string | undefined, query: string): ModelSection[] {
  if (!query.trim()) {
    if (!provider || provider === STARRED) return [];
    const rows = rowsFor(ctx, column, provider, '');
    return rows.length ? [{ provider, rows }] : [];
  }
  return providersIn(ctx, column)
    .sort((a, b) => Number(b === provider) - Number(a === provider))
    .map((p) => ({ provider: p, title: providerTitle(p), rows: rowsFor(ctx, column, p, query) }))
    .filter((s) => s.rows.length);
}

// The starred models this column has, in the order they were starred.
export function starredRows(ctx: PickerContext, column: string, starred: string[]): { provider: string; row: ModelRow }[] {
  const lists = new Map(providersIn(ctx, column).map((p) => [p, rowsFor(ctx, column, p, '')]));
  return unique(starred).flatMap((key) => {
    const split = key.indexOf(':');
    const provider = key.slice(0, split) || 'claude';
    const row = lists.get(provider)?.find((r) => r.id === key.slice(split + 1));
    return row ? [{ provider, row }] : [];
  });
}

// ---- The logins

export function loginLine(ctx: PickerContext): { primary: string; detail?: string } {
  const name = accountOf(ctx) ? loginName(ctx.accountId, ctx.accounts) : undefined;
  const pool = poolById(ctx, ctx.poolId);
  if (pool) return { primary: 'Login: Auto', detail: name && pool.accountIds.includes(ctx.accountId) ? `(${name} for now)` : undefined };
  return { primary: `Login: ${name ?? (ctx.accountId || 'Default')}`, detail: isUnpooledPin(ctx) ? '(not in a pool)' : undefined };
}

export function loginRows(ctx: PickerContext, column: string, provider: string | undefined, now: number): LoginRow[] {
  const pool = poolById(ctx, column);
  const pinned = !poolById(ctx, ctx.poolId);
  const rows = loginsIn(ctx, column, pool || provider === STARRED ? undefined : provider).map((a): LoginRow => {
    const badge = loginBadge(a);
    const left = badge?.stop ? 0 : roomOf(a);
    return {
      id: a.id,
      accountId: a.id,
      provider: a.provider,
      title: loginName(a.id, ctx.accounts),
      subtitle: [a.note, usageLine(a, now)].filter(Boolean).join(' · ') || undefined,
      room: left,
      words: badge?.words ?? (left === undefined ? undefined : percent(left)),
      badge,
      isSelected: pinned && a.id === ctx.accountId,
    };
  });
  if (!pool) return rows;
  return [{ id: '@auto', title: 'Auto', subtitle: 'The pool picks, and moves on when one runs out', isSelected: ctx.poolId === pool.id }, ...rows];
}

// ---- What a tap changes: one shape for a thread's change and a new thread's draft.

export type PickerChange = { accountId?: string; poolId?: string; provider?: string; model?: string; effort?: string };

export function pickModel(ctx: PickerContext, column: string, provider: string, id: string): PickerChange | undefined {
  if (isHome(ctx, column) && provider === ctx.provider) return { model: id };
  if (poolById(ctx, column)) return { poolId: column, provider, model: id };
  const accountId = pickUnpooled(ctx, provider);
  return accountId ? { accountId, model: id } : undefined;
}

// No accountId is Auto: the column's pool picks.
export function pickLoginChange(ctx: PickerContext, column: string, accountId: string | undefined): PickerChange | undefined {
  if (accountId) return !poolById(ctx, ctx.poolId) && ctx.accountId === accountId ? undefined : { accountId };
  return poolById(ctx, column) && ctx.poolId !== column ? { poolId: column } : undefined;
}

// The context as it will be once the change lands, for showing it straight away.
export function applyChange(ctx: PickerContext, change: PickerChange, now: number): PickerContext {
  const next = { ...ctx };
  const pool = poolById(ctx, change.poolId);
  if (change.accountId) {
    next.accountId = change.accountId;
    next.poolId = undefined;
    next.provider = accountOf(next)?.provider ?? next.provider;
  } else if (pool) {
    const offered = unique(poolLogins(pool, ctx.accounts).map((a) => a.provider));
    const wanted = change.provider ?? ctx.provider;
    next.poolId = pool.id;
    next.provider = offered.includes(wanted) ? wanted : (offered[0] ?? wanted);
    next.accountId = pickLogin(pool, ctx.accounts, next.provider, now, ctx.accountId) ?? next.accountId;
  }
  if (next.provider !== ctx.provider) {
    next.model = next.modelInUse = next.effort = next.effortInUse = undefined;
  }
  if (change.model) {
    next.model = change.model;
    next.modelInUse = undefined;
  }
  if (change.effort) next.effort = change.effort;
  // An effort the new model doesn't take goes.
  const levels = effortsOf(next);
  if (next.effort && !levels.includes(next.effort)) next.effort = undefined;
  if (next.effortInUse && !levels.includes(next.effortInUse)) next.effortInUse = undefined;
  return next;
}

// The same change on a new thread's draft.
export function applyToDraft(ctx: PickerContext, draft: Draft, change: PickerChange, now: number): Draft {
  const next = applyChange(ctx, change, now);
  const sameProvider = next.provider === ctx.provider;
  const where = change.accountId ? { accountId: change.accountId } : change.poolId ? { poolId: change.poolId } : { accountId: draft.accountId, poolId: draft.poolId };
  return {
    ...where,
    provider: next.provider,
    model: change.model ?? (sameProvider ? draft.model : undefined),
    effort: change.effort ?? (sameProvider ? next.effort && draft.effort : undefined),
  };
}

// The last picks, shared with the Mac so its next new thread starts from them too.
export function rememberPick(last: LastPicker | undefined, next: PickerContext, change: PickerChange): LastPicker {
  const pool = poolById(next, next.poolId);
  return {
    ...last,
    // A pool kept for certain folders isn't a choice to repeat elsewhere.
    ...(pool && !pool.folderKept ? { poolId: pool.id } : {}),
    ...(pool ? { poolProviders: { ...last?.poolProviders, [pool.id]: next.provider } } : {}),
    ...(change.model ? { models: { ...last?.models, [next.provider]: change.model } } : {}),
    ...(change.effort ? { efforts: { ...last?.efforts, [next.provider]: change.effort } } : {}),
  };
}

