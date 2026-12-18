/** Cells that are often confused (SPEC §8.3 group A weights, §7.4 E4.1). */
import type { CaseNo, Gender, NumberKey } from './types';

export interface ConfusablePair {
  a: { case: CaseNo; number: NumberKey };
  b: { case: CaseNo; number: NumberKey };
  /** genders for which the pair is a real trap (E4.1); undefined = all */
  genders?: Gender[];
  label: string;
}

/** Same-number case pairs that are confused (2↔4, 3↔6, 1↔4, 1↔5). */
export const CONFUSABLE_CASES: [CaseNo, CaseNo][] = [
  [2, 4],
  [3, 6],
  [1, 4],
  [1, 5],
];

export function areConfusable(c1: CaseNo, n1: NumberKey, c2: CaseNo, n2: NumberKey): boolean {
  if (c1 === c2 && n1 !== n2) return true; // same case, other number (7 sg ↔ 7 pl …)
  if (n1 !== n2) return false;
  return CONFUSABLE_CASES.some(([x, y]) => (x === c1 && y === c2) || (x === c2 && y === c1));
}

/** Pairs for E4.1 «Пары-ловушки». */
export const CONFUSABLE_PAIRS: ConfusablePair[] = [
  { a: { case: 4, number: 'pl' }, b: { case: 2, number: 'pl' }, genders: ['ma'], label: '4. pád мн. ≠ 2. pád мн. у одушевлённых: vidím pány, ale bez pánů' },
  { a: { case: 7, number: 'sg' }, b: { case: 7, number: 'pl' }, label: '7. pád ед. vs мн.: s pánem / s pány' },
  { a: { case: 6, number: 'sg' }, b: { case: 3, number: 'sg' }, genders: ['mi'], label: '6. pád vs 3. pád ед. у неодушевлённых: v lese / k lesu' },
  { a: { case: 2, number: 'sg' }, b: { case: 4, number: 'sg' }, genders: ['f', 'n', 'mi'], label: '2. pád vs 4. pád ед.: bez ženy / vidím ženu' },
  { a: { case: 1, number: 'pl' }, b: { case: 4, number: 'pl' }, genders: ['ma'], label: '1. pád мн. vs 4. pád мн. у одушевлённых: páni / pány' },
];
