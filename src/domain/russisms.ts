/** "Russisms": endings transferred from Russian (SPEC §8.3, group R). */
import type { CaseNo, NumberKey, Vzor } from './types';

export interface Russism {
  case: CaseNo;
  number: NumberKey;
  vzory: Vzor[];
  endings: string[];
  /** feedback text */
  text: string;
}

export const RUSSISMS: Russism[] = [
  { case: 7, number: 'pl', vzory: ['pán', 'hrad', 'město', 'muž', 'stroj'], endings: ['ami'], text: 'Это русское окончание -ами: у мужского и среднего рода в 7. pádě мн. ч. -y / -i (s pány, s městy, s muži).' },
  { case: 6, number: 'pl', vzory: ['pán', 'hrad', 'město'], endings: ['ach', 'ách'], text: 'Это русское окончание -ах: у мужского и среднего рода в 6. pádě мн. ч. -ech / -ích (o pánech, ve městech).' },
  { case: 3, number: 'pl', vzory: ['pán', 'hrad', 'město'], endings: ['am', 'ám'], text: 'Это русское окончание -ам: у мужского и среднего рода в 3. pádě мн. ч. -ům (pánům, městům).' },
  { case: 2, number: 'pl', vzory: ['pán', 'hrad'], endings: ['ov'], text: 'Это русское окончание -ов: по-чешски 2. pád мн. ч. мужского рода -ů (pánů, hradů).' },
  { case: 7, number: 'sg', vzory: ['pán', 'hrad', 'město'], endings: ['om'], text: 'Это русское окончание -ом: по-чешски 7. pád ед. ч. -em (pánem, hradem, městem).' },
  { case: 7, number: 'sg', vzory: ['žena'], endings: ['oj'], text: 'Это русское окончание -ой: по-чешски 7. pád ед. ч. -ou (ženou).' },
];

export function russismsFor(vzor: Vzor, c: CaseNo, n: NumberKey): Russism[] {
  return RUSSISMS.filter((r) => r.case === c && r.number === n && r.vzory.includes(vzor));
}
