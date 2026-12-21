/** Cross-pattern regularities shown as "шпаргалки" (SPEC §4.5). */
import type { CaseNo, Gender, NumberKey } from './types';

export interface CheatSheet {
  id: string;
  title: string;
  text: string;
  /** cases the sheet is about (it is shown on those case pages) */
  cases: CaseNo[];
}

export const CHEATSHEETS: CheatSheet[] = [
  { id: 'voc-pl', title: '1. pád = 5. pád во мн. числе', text: 'Во множественном числе звательный всегда совпадает с именительным. Звательный отличается только в ед. числе.', cases: [1, 5] },
  { id: 'n-145', title: 'Средний род: 1 = 4 = 5', text: 'У среднего рода 1., 4. и 5. pád всегда совпадают — и в ед., и во мн. числе.', cases: [1, 4, 5] },
  { id: 'acc', title: '4. pád: Mi 1 = 4, Ma 4 = 2 (ед.)', text: 'Муж. неодуш.: 1 = 4 в обоих числах. Муж. одуш.: 4 = 2 в ед. числе у pán, muž, soudce (vidím pána); у předseda — нет (předsedu). Во мн. числе 4 ≠ 2: vidím pány, не pánů.', cases: [4] },
  { id: 'dat-pl', title: '3. pád мн. ч.', text: '-ům (все мужские и město, kuře: pánům, strojům, kuřatům), -ám (žena), -ím (růže, píseň, moře, stavení), -em (kost).', cases: [3] },
  { id: 'loc-pl', title: '6. pád мн. ч.', text: '-ech (твёрдые муж./сред., kost), -ách (žena), -ích (мягкие и после чередования k/h/ch).', cases: [6] },
  { id: 'ins-pl', title: '7. pád мн. ч.', text: '-y (твёрдые муж./сред., předseda, kuře: kuřaty), -i (мягкие муж./сред.), -ami (žena), -emi (růže, píseň), -mi (kost), -ími (stavení). Не -ами: s pány, s městy.', cases: [7] },
  { id: 'ins-sg', title: '7. pád ед. ч.', text: '-em (муж., сред.), -ou (žena, předseda), -í (růže, píseň, kost), -ím (stavení).', cases: [7] },
  { id: 'gen-pl', title: '2. pád мн. ч.', text: '-ů (все мужские), нулевое (žena, město, kuře: kuřat), -í (мягкие женские и средние, kost).', cases: [2] },
  { id: 'dat-loc-sg', title: '6. pád ед. = 3. pád ед.', text: 'У женского рода и у одушевлённых мужских 6. pád ед. ч. совпадает с 3.', cases: [3, 6] },
];

const byId = (id: string) => CHEATSHEETS.find((c) => c.id === id)!;

/** The most relevant cheat sheet for a cell, or null. */
export function cheatSheetFor(gender: Gender, c: CaseNo, n: NumberKey): CheatSheet | null {
  if (n === 'pl') {
    if (c === 3) return byId('dat-pl');
    if (c === 6) return byId('loc-pl');
    if (c === 7) return byId('ins-pl');
    if (c === 2) return byId('gen-pl');
  }
  if (n === 'sg' && c === 7) return byId('ins-sg');
  if (gender === 'n' && (c === 1 || c === 4 || c === 5)) return byId('n-145');
  if ((gender === 'mi' && (c === 1 || c === 4)) || (gender === 'ma' && (c === 2 || c === 4))) return byId('acc');
  if (n === 'pl' && (c === 1 || c === 5)) return byId('voc-pl');
  if (n === 'sg' && (c === 3 || c === 6) && (gender === 'f' || gender === 'ma')) return byId('dat-loc-sg');
  return null;
}
