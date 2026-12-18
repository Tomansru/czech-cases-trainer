/** Stage-2 portions: the pattern table is learned in chunks (SPEC §7.2). */
import type { CaseNo, CaseNumber, NumberKey, Progress, Vzor } from './types';
import { unitKey } from './cases';

export const PORTIONS: CaseNumber[][] = [
  [{ case: 1, number: 'sg' }, { case: 4, number: 'sg' }, { case: 2, number: 'sg' }],
  [{ case: 6, number: 'sg' }, { case: 3, number: 'sg' }, { case: 7, number: 'sg' }],
  [{ case: 5, number: 'sg' }],
  [{ case: 1, number: 'pl' }, { case: 4, number: 'pl' }, { case: 2, number: 'pl' }],
  [{ case: 6, number: 'pl' }, { case: 3, number: 'pl' }, { case: 7, number: 'pl' }, { case: 5, number: 'pl' }],
  [],
];

export function openPortion(p: Pick<Progress, 'portions'>, vzor: Vzor): number {
  return Math.min(6, Math.max(1, p.portions[vzor] ?? 1));
}

/** Cells of all open portions (P6 = the whole table). */
export function portionCells(portion: number): CaseNumber[] {
  if (portion >= 6) return PORTIONS.slice(0, 5).flat();
  return PORTIONS.slice(0, portion).flat();
}

/** Cells to train for a vzor given portions and the number filter. */
export function stage2Cells(p: Pick<Progress, 'portions'>, vzor: Vzor, numbers: NumberKey[], usePortions: boolean): CaseNumber[] {
  const all: CaseNumber[] = usePortions
    ? portionCells(openPortion(p, vzor))
    : (['sg', 'pl'] as NumberKey[]).flatMap((n) => ([1, 2, 3, 4, 5, 6, 7] as CaseNo[]).map((c) => ({ case: c, number: n })));
  return all.filter((x) => numbers.includes(x.number));
}

/** Open the next portion when all cells of the current one have box ≥ 2. Returns the new progress (or the same object). */
export function advancePortions(p: Progress, vzor: Vzor): Progress {
  const cur = openPortion(p, vzor);
  if (cur >= 6) return p;
  const cells = PORTIONS[cur - 1];
  const done = cells.every((c) => (p.units.pattern[unitKey(vzor, c.case, c.number)]?.box ?? 0) >= 2);
  if (!done) return p;
  return { ...p, portions: { ...p.portions, [vzor]: cur + 1 } };
}
