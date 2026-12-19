// The model, effort and login a thread runs on, worked out the way Threadbear's
// own apps do it, so the pill above the message box reads the same as on the Mac.
import type { PhoneAccount, RunnerRow, ThreadRow, UsagePool } from './api';

export type ModelChoice = NonNullable<PhoneAccount['models']>[number];

const CLAUDE_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max'];
const CODEX_EFFORTS = ['low', 'medium', 'high', 'xhigh', 'max', 'ultra'];

function capital(word: string): string {
  return word ? word[0].toUpperCase() + word.slice(1).toLowerCase() : '';
}

export function effortTitle(level: string | undefined): string {
  if (!level) return '';
  return level === 'xhigh' ? 'Extra high' : capital(level);
}

// "claude-opus-5-5" reads "Opus 5.5", "opus" reads "Opus", "gpt-5-codex" reads "GPT-5-Codex".
export function modelTitle(model: string | undefined): string {
  if (!model) return 'Default';
  if (/^[a-z]+$/i.test(model)) return capital(model);
  if (model.toLowerCase().startsWith('gpt-')) {
    return model
      .split('-')
      .map((part, i) => (i === 0 ? part.toUpperCase() : capital(part)))
      .join('-');
  }
  const parts = model.split('-').filter(Boolean);
  if (parts[0] !== 'claude') return model;
  parts.shift();
  // A date on the end is not part of the name.
  if (/^\d{8}$/.test(parts[parts.length - 1] ?? '')) parts.pop();
  const [family, ...numbers] = parts;
  if (!family || !numbers.length || !/^[a-z]+$/i.test(family) || !numbers.every((n) => /^\d+$/.test(n))) return model;
  return `${capital(family)} ${numbers.join('.')}`;
}

export function findChoice(id: string | undefined, choices: ModelChoice[]): ModelChoice | undefined {
  if (!id) return undefined;
  return choices.find((c) => c.id === id) ?? choices.find((c) => c.model === id);
}

export function choiceTitle(id: string | undefined, choices: ModelChoice[]): string {
  return findChoice(id, choices)?.title ?? modelTitle(id);
}

// The effort levels a model takes. A model that lists none, among ones that do, takes none.
export function effortLevels(model: string | undefined, choices: ModelChoice[], provider: string): string[] {
  const found = findChoice(model, choices);
  if (found) {
    if (found.effortLevels?.length) return found.effortLevels;
    if (choices.some((c) => c.effortLevels?.length)) return [];
  }
  if (provider === 'codex') return CODEX_EFFORTS;
  if (provider === 'claude' || provider === '') return CLAUDE_EFFORTS;
  return [];
}

// A login's short name: its note or title, or the part of its email before the @.
export function loginName(account: PhoneAccount | undefined, fallback: string): string {
  if (!account) return fallback;
  const name = account.title || account.email || account.id;
  return name.includes('@') ? name.split('@')[0] : name;
}

export type ThreadSetup = {
  provider: string;
  account?: PhoneAccount;
  pool?: UsagePool;
  // The pools and logins this thread could move to, on its own Mac and provider.
  pools: UsagePool[];
  logins: PhoneAccount[];
  choices: ModelChoice[];
  // What the thread is set to, or what it falls back to when it's set to nothing.
  model?: string;
  effort?: string;
  efforts: string[];
  locked: boolean;
};

export function threadSetup(thread: ThreadRow, runner: RunnerRow | undefined, accounts: PhoneAccount[]): ThreadSetup {
  const mine = accounts.filter((a) => a.runnerId === thread.runnerId);
  const account = mine.find((a) => a.id === thread.accountId);
  const provider = thread.provider ?? account?.provider ?? 'claude';
  const logins = mine.filter((a) => a.provider === provider);
  const ids = new Set(logins.map((a) => a.id));
  const pools = (runner?.usagePools ?? []).filter((p) => p.accountIds.some((id) => ids.has(id)));
  const pool = thread.poolId ? pools.find((p) => p.id === thread.poolId) : undefined;
  const choices = account?.models ?? [];
  const model = thread.model || thread.modelInUse || pool?.defaultModels?.[provider] || runner?.defaults?.models?.[provider] || account?.defaultModel || undefined;
  const efforts = effortLevels(model, choices, provider);
  const set =
    thread.effort ||
    thread.effortInUse ||
    pool?.defaultEfforts?.[provider] ||
    runner?.defaults?.efforts?.[provider] ||
    account?.defaultEffort ||
    findChoice(model, choices)?.defaultEffort ||
    undefined;
  const effort = set && efforts.includes(set) ? set : undefined;
  return { provider, account, pool, pools, logins, choices, model, effort, efforts, locked: Boolean(pool?.lockModels) };
}

// "all · Opus 5.5 · Medium": the pool or login, the model, then the effort.
export function pillLabel(thread: ThreadRow, setup: ThreadSetup): string {
  const who = setup.pool?.title ?? (thread.accountId ? loginName(setup.account, thread.accountId) : undefined);
  const model = setup.model ? choiceTitle(setup.model, setup.choices) : undefined;
  return [who, model, effortTitle(setup.effort) || undefined].filter(Boolean).join(' · ') || 'Model';
}
