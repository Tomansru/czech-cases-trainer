/** Aggregates for the UI (SPEC §10.5, §13). */
import type { CaseNo, Layer, NumberKey, Progress, Vzor } from './types';
import { CASES, NUMBERS, VZORY, unitKey } from './cases';
import { isAutomatic, isDue, isMastered } from './srs';
import { dayKey } from './dates';

export function vzorUnitKeys(v: Vzor): string[] {
  const out: string[] = [];
  for (const n of NUMBERS) for (const c of CASES) out.push(unitKey(v, c as CaseNo, n as NumberKey));
  return out;
}

/** Share (0..1) of the 14 cells of a vzor with box ≥ 4 in a layer. */
export function vzorMastery(p: Progress, layer: 'pattern' | 'apply', v: Vzor): number {
  const keys = vzorUnitKeys(v);
  return keys.filter((k) => isMastered(p.units[layer][k])).length / keys.length;
}

/** Overall progress: share of the 196 apply cells with box ≥ 4. */
export function overallMastery(p: Progress): number {
  return VZORY.reduce((s, v) => s + vzorMastery(p, 'apply', v), 0) / VZORY.length;
}

/** Number of pattern + apply units due today. */
export function dueCount(p: Progress, today: number): number {
  let n = 0;
  for (const layer of ['pattern', 'apply'] as Layer[])
    for (const u of Object.values(p.units[layer])) if (isDue(u, today)) n++;
  return n;
}

/** «Автоматизм» badge: all 14 apply cells in box 5 with rtEma ≤ 6 s. */
export function vzorAutomatic(p: Progress, v: Vzor): boolean {
  return vzorUnitKeys(v).every((k) => isAutomatic(p.units.apply[k]));
}

export function todayStat(p: Progress, today: number): { answers: number; correct: number; accuracy: number } {
  const d = p.days[dayKey(today)];
  const answers = d?.answers ?? 0;
  const correct = d?.correct ?? 0;
  return { answers, correct, accuracy: answers ? correct / answers : 0 };
}

/** Stage-0/1 simple exercises: mastered when ≥ 18 of the last 20 are correct. */
export function simpleMastered(p: Progress, key: string): boolean {
  const s = p.simple[key];
  return !!s && s.recent.length >= 20 && s.recent.filter(Boolean).length >= 18;
}
