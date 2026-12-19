/** Shape checks for stored / imported data: a value either has the current shape or is rejected (null). */
import type { Progress, Settings } from '../domain/types';

const isObj = (x: unknown): x is Record<string, unknown> => !!x && typeof x === 'object' && !Array.isArray(x);

const LAYERS = ['pattern', 'apply', 'recog', 'vzorPick'] as const;
const RECORD_FIELDS = [
  'levels', 'simple', 'letters', 'triggers', 'confusion', 'hardWords', 'portions', 'days', 'moduleDone',
] as const satisfies readonly (keyof Progress)[];

export function parseProgress(raw: unknown): Progress | null {
  if (!isObj(raw)) return null;
  const { units, streak } = raw;
  const ok =
    typeof raw.createdAt === 'string' &&
    typeof raw.updatedAt === 'string' &&
    typeof raw.diacriticSlips === 'number' &&
    Array.isArray(raw.starred) &&
    raw.starred.every((x) => typeof x === 'string') &&
    isObj(units) &&
    LAYERS.every((l) => isObj(units[l])) &&
    RECORD_FIELDS.every((k) => isObj(raw[k])) &&
    isObj(streak) &&
    typeof streak.current === 'number' &&
    typeof streak.best === 'number' &&
    typeof streak.lastDay === 'string';
  return ok ? (raw as unknown as Progress) : null;
}

const SETTINGS_CHECKS: { [K in keyof Settings]: (v: unknown) => boolean } = {
  theme: (v) => v === 'system' || v === 'light' || v === 'dark',
  forgiveDiacritics: (v) => typeof v === 'boolean',
  showKeyboard: (v) => v === 'auto' || v === 'always' || v === 'never',
  dailyGoal: (v) => typeof v === 'number' && Number.isInteger(v) && v > 0,
};

export function parseSettings(raw: unknown): Settings | null {
  if (!isObj(raw)) return null;
  const keys = Object.keys(SETTINGS_CHECKS) as (keyof Settings)[];
  return keys.every((k) => SETTINGS_CHECKS[k](raw[k])) ? (Object.fromEntries(keys.map((k) => [k, raw[k]])) as unknown as Settings) : null;
}
