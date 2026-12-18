import type { CaseNo, Gender, NumberKey, Vzor } from './types';

export const CASES: readonly CaseNo[] = [1, 2, 3, 4, 5, 6, 7];
export const NUMBERS: readonly NumberKey[] = ['sg', 'pl'];
export const GENDERS: readonly Gender[] = ['ma', 'mi', 'f', 'n'];

export const VZORY: readonly Vzor[] = [
  'pán', 'muž', 'předseda', 'soudce',
  'hrad', 'stroj',
  'žena', 'růže', 'píseň', 'kost',
  'město', 'moře', 'kuře', 'stavení',
];

export const VZORY_BY_GENDER: Record<Gender, Vzor[]> = {
  ma: ['pán', 'muž', 'předseda', 'soudce'],
  mi: ['hrad', 'stroj'],
  f: ['žena', 'růže', 'píseň', 'kost'],
  n: ['město', 'moře', 'kuře', 'stavení'],
};

export interface CaseInfo {
  no: CaseNo;
  cs: string;
  questions: string;
  ru: string;
  ruShort: string;
  /** UI label, e.g. "2. pád · род." */
  label: string;
}

export const CASE_INFO: Record<CaseNo, CaseInfo> = {
  1: { no: 1, cs: 'nominativ', questions: 'kdo? co?', ru: 'именительный', ruShort: 'им.', label: '1. pád · им.' },
  2: { no: 2, cs: 'genitiv', questions: 'koho? čeho?', ru: 'родительный', ruShort: 'род.', label: '2. pád · род.' },
  3: { no: 3, cs: 'dativ', questions: 'komu? čemu?', ru: 'дательный', ruShort: 'дат.', label: '3. pád · дат.' },
  4: { no: 4, cs: 'akuzativ', questions: 'koho? co?', ru: 'винительный', ruShort: 'вин.', label: '4. pád · вин.' },
  5: { no: 5, cs: 'vokativ', questions: 'обращение (oslovujeme, voláme)', ru: 'звательный', ruShort: 'зват.', label: '5. pád · зват.' },
  6: { no: 6, cs: 'lokál', questions: '(o) kom? (o) čem?', ru: 'предложный', ruShort: 'предл.', label: '6. pád · предл.' },
  7: { no: 7, cs: 'instrumentál', questions: 'kým? čím?', ru: 'творительный', ruShort: 'твор.', label: '7. pád · твор.' },
};

export const GENDER_LABEL: Record<Gender, string> = {
  ma: 'Ma · муж. одуш.',
  mi: 'Mi · муж. неодуш.',
  f: 'F · жен.',
  n: 'N · сред.',
};

export const NUMBER_LABEL: Record<NumberKey, string> = { sg: 'ед.', pl: 'мн.' };

/** "pán|3|sg" */
export function unitKey(vzor: Vzor, c: CaseNo, n: NumberKey): string {
  return `${vzor}|${c}|${n}`;
}

/** "3|sg" — key of a case×number pair (recog layer, table inputs) */
export function cellKey(c: CaseNo, n: NumberKey): string {
  return `${c}|${n}`;
}

export function parseUnitKey(key: string): { vzor: Vzor; case: CaseNo; number: NumberKey } {
  const [vzor, c, n] = key.split('|');
  return { vzor: vzor as Vzor, case: Number(c) as CaseNo, number: n as NumberKey };
}

export function parseCellKey(key: string): { case: CaseNo; number: NumberKey } {
  const [c, n] = key.split('|');
  return { case: Number(c) as CaseNo, number: n as NumberKey };
}

export function genderOfVzor(v: Vzor): Gender {
  for (const g of GENDERS) if (VZORY_BY_GENDER[g].includes(v)) return g;
  throw new Error(`unknown vzor ${v}`);
}

export function isVzor(x: unknown): x is Vzor {
  return typeof x === 'string' && (VZORY as readonly string[]).includes(x);
}

export function isGender(x: unknown): x is Gender {
  return x === 'ma' || x === 'mi' || x === 'f' || x === 'n';
}

export function numbersFor(mode: 'sg' | 'pl' | 'both'): NumberKey[] {
  return mode === 'both' ? ['sg', 'pl'] : [mode];
}
