/** Choosing the next unit and word (SPEC §10.4). */
import type { Noun, Progress, UnitState } from './types';
import type { Rng } from './rng';
import { randInt, weightedPick } from './rng';
import { priority } from './srs';

export interface PickUnitOptions {
  today: number;
  /** unit keys of the previous tasks, most recent last; the last 2 are excluded */
  recent: readonly string[];
  /** new units (box 0) already introduced in this session */
  newUsed: number;
  newLimit: number;
  /** disable the "not in the last 2 tasks" rule (E3.4 series) */
  allowRepeat?: boolean;
}

/** Max new units per session: 30 % of its length (6 for 20). Unlimited sessions: 6 per 20 tasks done. */
export function newUnitLimit(length: number, done = 0): number {
  if (length > 0) return Math.max(1, Math.round(length * 0.3));
  return 6 + Math.floor(done * 0.3);
}

function isNewUnit(u: UnitState | undefined): boolean {
  return !u || u.box === 0;
}

export function unitWeight(
  key: string,
  states: Record<string, UnitState>,
  opts: PickUnitOptions,
  othersExist: boolean,
): number {
  const u = states[key];
  if (isNewUnit(u) && opts.newUsed >= opts.newLimit && othersExist) return 0;
  return priority(u, opts.today);
}

/** Weighted random choice of a unit key by priority; null if `keys` is empty. */
export function pickUnit(rng: Rng, keys: readonly string[], states: Record<string, UnitState>, opts: PickUnitOptions): string | null {
  if (keys.length === 0) return null;
  let pool = keys.slice();
  if (!opts.allowRepeat) {
    const last2 = new Set(opts.recent.slice(-2));
    const filtered = pool.filter((k) => !last2.has(k));
    if (filtered.length) pool = filtered;
  }
  const othersExist = pool.some((k) => !isNewUnit(states[k]));
  return weightedPick(rng, pool, (k) => unitWeight(k, states, opts, othersExist));
}

export interface WordContext {
  progress: Pick<Progress, 'hardWords' | 'starred'>;
  usedInSession: ReadonlySet<string>;
}

/** Word weight (SPEC §10.4). */
export function wordWeight(noun: Noun, ctx: WordContext): number {
  let w = 1;
  if (ctx.progress.hardWords[noun.id]) w *= 3;
  if (ctx.progress.starred.includes(noun.id)) w *= 3;
  if (ctx.usedInSession.has(noun.id)) w *= 0.05;
  if (noun.rank <= 300) w *= 1.5;
  return w;
}

export function pickWord(rng: Rng, pool: readonly Noun[], ctx: WordContext, extra?: (n: Noun) => number): Noun | null {
  if (pool.length === 0) return null;
  return weightedPick(rng, pool, (n) => wordWeight(n, ctx) * (extra ? extra(n) : 1));
}

/** In-session repeat after 3–5 tasks. */
export function repeatOffset(rng: Rng): number {
  return randInt(rng, 3, 5);
}
