/** Leitner system with 6 boxes (SPEC §10.2–10.4). */
import type { AnswerMode, Box, Layer, Level, UnitState } from './types';

/** days until the next show, for boxes 0..5 */
export const INTERVALS = [0, 0, 1, 3, 7, 21] as const;

export const MASTERED_BOX = 4;
export const AUTOMATISM_RT_MS = 6000;

export function newUnit(): UnitState {
  return { box: 0, due: 0, last: 0, seen: 0, correct: 0, wrong: 0, streak: 0, ema: 0 };
}

/** Box ceiling depending on how the answer was given (SPEC §10.3 table). */
export function boxCap(layer: Layer, mode: AnswerMode, level: Level): Box {
  if (layer === 'recog' || layer === 'vzorPick') return 5;
  if (mode === 'choice' || mode === 'grid' || mode === 'pick') return 2;
  // input / table
  if (level <= 2) return 2;
  if (layer === 'pattern') return 5;
  // apply
  return level === 3 ? 4 : 5;
}

export interface UnitAnswer {
  layer: Layer;
  correct: boolean;
  mode: AnswerMode;
  effectiveLevel: Level;
  hinted: boolean;
  diacriticSlip: boolean;
  rtMs: number;
  today: number;
}

export function updateUnit(prev: UnitState | undefined, a: UnitAnswer): UnitState {
  const u: UnitState = { ...(prev ?? newUnit()) };
  const isNew = u.seen === 0;
  const score = a.correct && !a.hinted ? 1 : 0;
  u.seen += 1;
  u.ema = isNew ? score : 0.7 * u.ema + 0.3 * score;
  if (a.mode === 'input' && a.rtMs > 0) u.rtEma = u.rtEma ? 0.7 * u.rtEma + 0.3 * a.rtMs : a.rtMs;
  u.last = a.today;
  if (!a.correct) {
    u.wrong += 1;
    u.streak = 0;
    u.box = Math.max(1, u.box - 2) as Box;
    u.due = a.today;
    return u;
  }
  u.correct += 1;
  u.streak += 1;
  const cap = boxCap(a.layer, a.mode, a.effectiveLevel);
  if (a.hinted || a.diacriticSlip) {
    u.box = Math.max(u.box, 1) as Box;
  } else if (u.due <= a.today || u.box <= 1) {
    u.box = Math.min(Math.max(u.box, 0) + 1, Math.max(cap, u.box)) as Box;
  }
  u.due = a.today + INTERVALS[u.box];
  return u;
}

/** Scheduling priority of a unit (SPEC §10.4). Undefined = never seen. */
export function priority(u: UnitState | undefined, today: number): number {
  let base: number;
  if (!u || u.box === 0) base = 1.0;
  else if (u.due <= today) {
    const overdue = Math.min(today - u.due, 7);
    base = 3.0 + 0.3 * overdue + 0.4 * (5 - u.box);
  } else base = 0.2;
  const weakness = !u || u.seen === 0 ? 1 : 1 + 2 * (1 - u.ema);
  return base * weakness;
}

export function isDue(u: UnitState | undefined, today: number): boolean {
  return !!u && u.box >= 1 && u.due <= today;
}

export function isMastered(u: UnitState | undefined): boolean {
  return !!u && u.box >= MASTERED_BOX;
}

export function isAutomatic(u: UnitState | undefined): boolean {
  return !!u && u.box === 5 && (u.rtEma ?? Infinity) <= AUTOMATISM_RT_MS;
}
