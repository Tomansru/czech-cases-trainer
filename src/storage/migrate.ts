/** Schema versioning for stored progress/settings (SPEC §11.3). */
import type { Progress, Settings } from '../domain/types';
import { PROGRESS_VERSION, SETTINGS_VERSION, defaultSettings, emptyProgress } from '../domain/progress';

// eslint-disable-next-line @typescript-eslint/no-explicit-any
export type Migration = (raw: any) => any;

/**
 * PROGRESS_MIGRATIONS[n] converts a version-n object into version n+1.
 * Version 0 = an object without a `version` field (pre-release builds) → filled with defaults.
 */
export const PROGRESS_MIGRATIONS: Record<number, Migration> = {
  0: (raw) => ({ ...raw, version: 1 }),
};

export const SETTINGS_MIGRATIONS: Record<number, Migration> = {
  0: (raw) => ({ ...raw, version: 1 }),
};

export type MigrateResult<T> =
  | { ok: true; value: T; migrated: boolean }
  | { ok: false; reason: 'future' | 'invalid'; version?: number };

function isObj(x: unknown): x is Record<string, unknown> {
  return !!x && typeof x === 'object' && !Array.isArray(x);
}

function runMigrations(
  raw: Record<string, unknown>,
  target: number,
  migrations: Record<number, Migration>,
): MigrateResult<Record<string, unknown>> {
  let v = typeof raw.version === 'number' ? raw.version : 0;
  if (!Number.isInteger(v) || v < 0) return { ok: false, reason: 'invalid' };
  if (v > target) return { ok: false, reason: 'future', version: v };
  let cur = raw;
  const migrated = v < target;
  while (v < target) {
    const m = migrations[v];
    if (!m) return { ok: false, reason: 'invalid', version: v };
    cur = m(cur);
    v = typeof cur.version === 'number' ? cur.version : v + 1;
  }
  return { ok: true, value: cur, migrated };
}

/** Fill missing/invalid fields with defaults so the rest of the app can trust the shape. */
export function sanitizeProgress(raw: Record<string, unknown>, nowIso: string): Progress {
  const base = emptyProgress(nowIso);
  const obj = <T>(x: unknown, d: T): T => (isObj(x) ? (x as T) : d);
  const units = obj(raw.units, base.units);
  return {
    version: 1,
    createdAt: typeof raw.createdAt === 'string' ? raw.createdAt : base.createdAt,
    updatedAt: typeof raw.updatedAt === 'string' ? raw.updatedAt : base.updatedAt,
    units: {
      pattern: obj(units.pattern, {}),
      apply: obj(units.apply, {}),
      recog: obj(units.recog, {}),
      vzorPick: obj(units.vzorPick, {}),
    },
    levels: obj(raw.levels, {}),
    simple: obj(raw.simple, {}),
    letters: obj(raw.letters, {}),
    triggers: obj(raw.triggers, {}),
    confusion: obj(raw.confusion, {}),
    hardWords: obj(raw.hardWords, {}),
    starred: Array.isArray(raw.starred) ? (raw.starred.filter((x) => typeof x === 'string') as string[]) : [],
    portions: obj(raw.portions, {}),
    days: obj(raw.days, {}),
    streak: isObj(raw.streak) ? (raw.streak as Progress['streak']) : base.streak,
    diacriticSlips: typeof raw.diacriticSlips === 'number' ? raw.diacriticSlips : 0,
    moduleDone: obj(raw.moduleDone, {}),
  };
}

export function sanitizeSettings(raw: Record<string, unknown>): Settings {
  const d = defaultSettings();
  const pick = <K extends keyof Settings>(k: K, ok: (v: unknown) => boolean): Settings[K] =>
    ok(raw[k]) ? (raw[k] as Settings[K]) : d[k];
  return {
    version: 1,
    theme: pick('theme', (v) => v === 'system' || v === 'light' || v === 'dark'),
    forgiveDiacritics: pick('forgiveDiacritics', (v) => typeof v === 'boolean'),
    numberMode: pick('numberMode', (v) => v === 'sg' || v === 'pl' || v === 'both'),
    sessionLength: pick('sessionLength', (v) => v === 10 || v === 20 || v === 30 || v === 0),
    answerMode: pick('answerMode', (v) => v === 'auto' || v === 'input' || v === 'choice'),
    maxRank: pick('maxRank', (v) => v === 500 || v === 1000 || v === 2000 || v === 0),
    includeIrregular: pick('includeIrregular', (v) => typeof v === 'boolean'),
    showKeyboard: pick('showKeyboard', (v) => v === 'auto' || v === 'always' || v === 'never'),
    sound: pick('sound', (v) => typeof v === 'boolean'),
    dailyGoal: pick('dailyGoal', (v) => typeof v === 'number' && v > 0),
  };
}

export function migrateProgress(
  raw: unknown,
  nowIso: string,
  migrations: Record<number, Migration> = PROGRESS_MIGRATIONS,
  target: number = PROGRESS_VERSION,
): MigrateResult<Progress> {
  if (!isObj(raw)) return { ok: false, reason: 'invalid' };
  const r = runMigrations(raw, target, migrations);
  if (!r.ok) return r;
  return { ok: true, value: sanitizeProgress(r.value, nowIso), migrated: r.migrated };
}

export function migrateSettings(
  raw: unknown,
  migrations: Record<number, Migration> = SETTINGS_MIGRATIONS,
  target: number = SETTINGS_VERSION,
): MigrateResult<Settings> {
  if (!isObj(raw)) return { ok: false, reason: 'invalid' };
  const r = runMigrations(raw, target, migrations);
  if (!r.ok) return r;
  return { ok: true, value: sanitizeSettings(r.value), migrated: r.migrated };
}
