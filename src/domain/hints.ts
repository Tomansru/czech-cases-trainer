/** Hint ladder L1–L6 (SPEC §6). */
import type { Level, Progress, ScopeLevelState, SupportKey, Supports, Vzor } from './types';
import { VZORY_BY_GENDER, isVzor } from './cases';
import { vzorMastery } from './mastery';

export const LEVEL_SUPPORTS: Record<Level, Supports> = {
  1: { cell: true, table: true, vzor: true, caseName: true, trigger: true, gender: true },
  2: { cell: false, table: true, vzor: true, caseName: true, trigger: true, gender: true },
  3: { cell: false, table: false, vzor: true, caseName: true, trigger: true, gender: true },
  4: { cell: false, table: false, vzor: false, caseName: true, trigger: true, gender: true },
  5: { cell: false, table: false, vzor: false, caseName: false, trigger: true, gender: true },
  6: { cell: false, table: false, vzor: false, caseName: false, trigger: false, gender: false },
};

const SUPPORT_NAMES: Record<SupportKey, string> = {
  cell: 'подсветка клетки',
  table: 'таблица',
  vzor: 'образец',
  caseName: 'падеж',
  trigger: 'триггер',
  gender: 'род',
};

/** Order in which the «Подсказка» button reveals hidden supports: O5/O6 → O4 → O3 → O2 → O1. */
const REVEAL_ORDER: SupportKey[][] = [['trigger', 'gender'], ['caseName'], ['vzor'], ['table'], ['cell']];

export function supportsFor(level: Level): Supports {
  return { ...LEVEL_SUPPORTS[level] };
}

/**
 * Allowed level range of a scope ("m2:pán", "m4:ma", "m5", …). Stage 2 has the single level L3: the pattern
 * word is the answer itself, so its table is never shown before answering (only through «Подсказка»).
 */
export function levelRange(scope: string): [Level, Level] {
  const m = scope.split(':')[0];
  switch (m) {
    case 'm2':
      return [3, 3];
    case 'm3':
      return [1, 4];
    case 'm4':
      return [2, 4];
    case 'm5':
      return [3, 6];
    case 'm6':
      return [4, 6];
    default:
      return [1, 6];
  }
}

/** Levels to choose from in the setup and the session header; none when the scope has a single level. */
export function levelChoices(scope: string): Level[] {
  const [lo, hi] = levelRange(scope);
  const out: Level[] = [];
  if (lo < hi) for (let l = lo; l <= hi; l++) out.push(l as Level);
  return out;
}

export function clampLevel(level: number, scope: string): Level {
  const [lo, hi] = levelRange(scope);
  return Math.min(hi, Math.max(lo, level)) as Level;
}

export interface RevealResult {
  supports: Supports;
  revealed: SupportKey[];
  /** nothing left to reveal: this press means «Сдаюсь» (show the answer) */
  gaveUp: boolean;
}

export function revealNext(s: Supports): RevealResult {
  for (const group of REVEAL_ORDER) {
    const hidden = group.filter((k) => !s[k]);
    if (hidden.length) {
      const next = { ...s };
      for (const k of hidden) next[k] = true;
      return { supports: next, revealed: hidden, gaveUp: false };
    }
  }
  return { supports: s, revealed: [], gaveUp: true };
}

/** Highest level whose visible supports include everything visible now (SPEC §6.4). */
export function effectiveLevel(s: Supports): Level {
  for (let l = 6; l >= 1; l--) {
    const ls = LEVEL_SUPPORTS[l as Level];
    if ((Object.keys(s) as SupportKey[]).every((k) => !s[k] || ls[k])) return l as Level;
  }
  return 1;
}

/** "Junior" scopes whose max level lets a new scope start one level higher (SPEC §6.5). */
function juniorScopes(scope: string): string[] {
  const [m, rest] = scope.split(':');
  if (m === 'm4' && rest) {
    const vz: Vzor[] = rest === 'all' ? Object.values(VZORY_BY_GENDER).flat() : (VZORY_BY_GENDER[rest as keyof typeof VZORY_BY_GENDER] ?? []);
    return vz.map((v) => `m3:${v}`);
  }
  if (m === 'm5') return ['m4:all'];
  if (m === 'm6') return ['m5'];
  return [];
}

/**
 * The learner is ahead of a new scope: stage 3 — the pattern table is mastered in stage 2 (stage 2 has no levels
 * to reach); stages 4–6 — every junior scope is at its max level.
 */
function juniorDone(scope: string, progress: Pick<Progress, 'levels' | 'units'>): boolean {
  const [m, rest] = scope.split(':');
  if (m === 'm3') return !!rest && isVzor(rest) && vzorMastery(progress, 'pattern', rest) === 1;
  const juniors = juniorScopes(scope);
  return (
    juniors.length > 0 &&
    juniors.every((j) => {
      const st = progress.levels[j];
      return !!st && st.level === levelRange(j)[1];
    })
  );
}

export function initialLevelState(scope: string, progress: Pick<Progress, 'levels' | 'units'>): ScopeLevelState {
  const [lo] = levelRange(scope);
  return { level: clampLevel(juniorDone(scope, progress) ? lo + 1 : lo, scope), auto: true, window: [] };
}

export function getLevelState(scope: string, progress: Pick<Progress, 'levels' | 'units'>): ScopeLevelState {
  const st = progress.levels[scope];
  if (!st) return initialLevelState(scope, progress);
  return { ...st, level: clampLevel(st.level, scope) };
}

export type LevelChange = { scope: string; from: Level; to: Level; direction: 'up' | 'down' };

/**
 * Record a task result (fully correct, no hints) in the scope window and apply
 * promotion (≥8/10 and last 4 correct) / demotion (≥3 wrong in last 6).
 */
export function recordLevelResult(
  st: ScopeLevelState,
  scope: string,
  fullyCorrect: boolean,
): { state: ScopeLevelState; change: LevelChange | null } {
  const window = [...st.window, fullyCorrect].slice(-10);
  if (!st.auto) return { state: { ...st, window }, change: null };
  const [lo, hi] = levelRange(scope);
  const last6 = window.slice(-6);
  if (last6.filter((x) => !x).length >= 3 && st.level > lo) {
    const to = (st.level - 1) as Level;
    return { state: { ...st, level: to, window: [] }, change: { scope, from: st.level, to, direction: 'down' } };
  }
  const correct = window.filter(Boolean).length;
  const last4 = window.slice(-4);
  if (window.length >= 4 && correct >= 8 && last4.length === 4 && last4.every(Boolean) && st.level < hi) {
    const to = (st.level + 1) as Level;
    return { state: { ...st, level: to, window: [] }, change: { scope, from: st.level, to, direction: 'up' } };
  }
  return { state: { ...st, window }, change: null };
}

/** Name of the support removed/returned when moving between two adjacent levels (for the banner). */
export function changedSupportName(from: Level, to: Level): string {
  const a = LEVEL_SUPPORTS[Math.min(from, to) as Level];
  const b = LEVEL_SUPPORTS[Math.max(from, to) as Level];
  const keys = (Object.keys(a) as SupportKey[]).filter((k) => a[k] && !b[k]);
  return keys.map((k) => SUPPORT_NAMES[k]).join(' и ');
}
