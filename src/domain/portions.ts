/** Stage-2 portions: the pattern table is learned in chunks (SPEC §7.2). */
import type { CaseNo, CaseNumber, NumberKey, Progress, Vzor } from './types';
import { unitKey } from './cases';

const PORTIONS: CaseNumber[][] = [
  [{ case: 1, number: 'sg' }, { case: 4, number: 'sg' }, { case: 2, number: 'sg' }],
  [{ case: 6, number: 'sg' }, { case: 3, number: 'sg' }, { case: 7, number: 'sg' }],
  [{ case: 5, number: 'sg' }],
  [{ case: 1, number: 'pl' }, { case: 4, number: 'pl' }, { case: 2, number: 'pl' }],
  [{ case: 6, number: 'pl' }, { case: 3, number: 'pl' }, { case: 7, number: 'pl' }, { case: 5, number: 'pl' }],
  [],
];

const WHOLE_TABLE: CaseNumber[] = (['sg', 'pl'] as NumberKey[]).flatMap((n) =>
  ([1, 2, 3, 4, 5, 6, 7] as CaseNo[]).map((c) => ({ case: c, number: n })),
);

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
  const all = usePortions ? portionCells(openPortion(p, vzor)) : WHOLE_TABLE;
  return all.filter((x) => numbers.includes(x.number));
}

/** Cells learned together with this one: its portion, or the whole table (number filter applied) when portions are off. */
function groupOf(cell: CaseNumber, numbers: NumberKey[], usePortions: boolean): CaseNumber[] {
  const group = usePortions
    ? (PORTIONS.find((g) => g.some((c) => c.case === cell.case && c.number === cell.number)) ?? [cell])
    : WHOLE_TABLE;
  return group.filter((c) => numbers.includes(c.number));
}

/**
 * «Запомните» card before a stage-2 task (SPEC §7.2): the cells of every group (portion, or the whole table
 * with portions off) that the task touches and in which no cell has been answered yet. Null = no card.
 */
export function memoriseCells(
  p: Pick<Progress, 'units'>,
  vzor: Vzor,
  targets: CaseNumber[],
  numbers: NumberKey[],
  usePortions: boolean,
): CaseNumber[] | null {
  const unseen = (c: CaseNumber) => (p.units.pattern[unitKey(vzor, c.case, c.number)]?.seen ?? 0) === 0;
  const out: CaseNumber[] = [];
  for (const t of targets) {
    const group = groupOf(t, numbers, usePortions);
    if (!group.every(unseen)) continue;
    for (const c of group) if (!out.some((o) => o.case === c.case && o.number === c.number)) out.push(c);
  }
  return out.length ? out : null;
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
