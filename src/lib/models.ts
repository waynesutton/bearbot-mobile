// Model and effort names and levels, worked out the way Threadbear's own apps do
// it. What the model picker shows and changes is in model-picker.ts.
import type { PhoneAccount } from './api';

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
