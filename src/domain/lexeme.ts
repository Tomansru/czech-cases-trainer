/** Helpers to treat pattern words and dictionary nouns uniformly. */
import type { CaseForms, CaseNo, CaseNumber, Forms, Gender, Lexeme, Noun, NumberKey, Vzor } from './types';
import { PATTERNS } from './vzory';
import { CASES, NUMBERS } from './cases';

/** Minimal shape needed by checking / distractors / rules. */
export interface Paradigm {
  id: string;
  lemma: string;
  gender: Gender;
  vzor: Vzor;
  forms: Forms;
  irregular: boolean;
  only?: NumberKey;
  ru?: string;
  note?: string;
}

export function patternParadigm(v: Vzor): Paradigm {
  const p = PATTERNS[v];
  return { id: `vzor:${v}`, lemma: v, gender: p.gender, vzor: v, forms: p.forms, irregular: false };
}

export function toLexeme(p: Paradigm | Noun): Lexeme {
  return {
    id: p.id,
    lemma: p.lemma,
    ru: p.ru,
    gender: p.gender,
    vzor: p.vzor,
    irregular: p.irregular,
    ...(p.note ? { note: p.note } : {}),
  };
}

export function cellForms(p: { forms: Forms }, c: CaseNo, n: NumberKey): string[] {
  return p.forms[n]?.[c - 1] ?? [];
}

export function hasNumber(p: { forms: Forms; only?: NumberKey }, n: NumberKey): boolean {
  if (p.only && p.only !== n) return false;
  return (p.forms[n] as CaseForms).some((c) => c.length > 0);
}

/** All (form, case, number) triples of a paradigm. */
export function allFormEntries(p: { forms: Forms }): { form: string; case: CaseNo; number: NumberKey }[] {
  const out: { form: string; case: CaseNo; number: NumberKey }[] = [];
  for (const n of NUMBERS)
    for (const c of CASES) for (const f of p.forms[n][c - 1] ?? []) out.push({ form: f, case: c, number: n });
  return out;
}

/** Cells (case × number) whose variants contain `form` exactly. */
export function cellsWithForm(p: { forms: Forms }, form: string, numbers: readonly NumberKey[] = NUMBERS): CaseNumber[] {
  const out: CaseNumber[] = [];
  for (const n of numbers) for (const c of CASES) if ((p.forms[n][c - 1] ?? []).includes(form)) out.push({ case: c, number: n });
  return out;
}
