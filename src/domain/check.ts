/** Answer checking for typed forms (SPEC §8.2). */
import type { CaseNo, CaseNumber, NumberKey, Verdict } from './types';
import { normalize, stripDiacritics } from './normalize';
import { allFormEntries, type Paradigm } from './lexeme';
import { splitEnding } from './endings';
import { russismsFor } from './russisms';

export interface CheckContext {
  /** the word whose form is asked (pattern word or dictionary noun); null = check only against `answers` */
  paradigm: Paradigm | null;
  case: CaseNo;
  number: NumberKey;
  /** template text before the slot, e.g. "Nemůžu žít bez" — lets "bez kávy" count */
  before?: string;
}

/** Russism candidates for the cell (stem + false ending), normalized. */
export function russismCandidates(p: Paradigm, c: CaseNo, n: NumberKey): string[] {
  const main = p.forms[n][c - 1]?.[0];
  if (!main) return [];
  const split = splitEnding(main, p, c, n);
  if (!split.reliable) return [];
  const out: string[] = [];
  for (const r of russismsFor(p.vzor, c, n)) for (const e of r.endings) out.push(normalize(split.stem + e));
  return out;
}

function stripPrefix(a: string, before: string | undefined): string {
  if (!before || !a.includes(' ')) return a;
  const idx = a.lastIndexOf(' ');
  const head = a.slice(0, idx);
  const tail = a.slice(idx + 1);
  const b = normalize(before);
  if (b === head || b.endsWith(' ' + head)) return tail;
  // tolerate missing diacritics in the repeated preposition/verb
  const sb = stripDiacritics(b);
  const sh = stripDiacritics(head);
  if (sb === sh || sb.endsWith(' ' + sh)) return tail;
  return a;
}

export function checkForm(input: string, answers: string[], ctx: CheckContext): Verdict {
  let a = normalize(input);
  if (a === '') return { kind: 'empty' };
  a = stripPrefix(a, ctx.before);
  const V = answers.map(normalize);
  const exact = V.indexOf(a);
  if (exact >= 0) return { kind: 'correct', variantIndex: exact };

  const entries = ctx.paradigm ? allFormEntries(ctx.paradigm) : [];
  const other = entries.filter((e) => !V.includes(normalize(e.form)));
  const cellsOf = (x: string): CaseNumber[] => {
    const seen = new Set<string>();
    const out: CaseNumber[] = [];
    for (const e of other)
      if (normalize(e.form) === x && !seen.has(`${e.case}|${e.number}`)) {
        seen.add(`${e.case}|${e.number}`);
        out.push({ case: e.case, number: e.number });
      }
    return out;
  };

  const sa = stripDiacritics(a);
  const sIdx = V.findIndex((v) => stripDiacritics(v) === sa);
  if (sIdx >= 0) {
    const asOther = cellsOf(a);
    if (asOther.length) return { kind: 'wrong', reason: 'otherCell', cells: asOther };
    if (other.some((e) => stripDiacritics(normalize(e.form)) === sa)) return { kind: 'wrong', reason: 'lengthMatters' };
    return { kind: 'diacritics', expected: answers[sIdx] };
  }
  const asOther = cellsOf(a);
  if (asOther.length) return { kind: 'wrong', reason: 'otherCell', cells: asOther };
  if (ctx.paradigm && russismCandidates(ctx.paradigm, ctx.case, ctx.number).includes(a))
    return { kind: 'wrong', reason: 'russism' };
  return { kind: 'wrong', reason: 'unknown' };
}

/** Does the verdict count as a correct answer under the "forgive diacritics" setting? */
export function isAccepted(v: Verdict, forgiveDiacritics: boolean): boolean {
  return v.kind === 'correct' || (v.kind === 'diacritics' && forgiveDiacritics);
}
