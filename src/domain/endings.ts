/** Split a form into stem + ending using the pattern's ending table (SPEC §9.2). */
import type { CaseNo, NumberKey, Vzor } from './types';
import { PATTERNS } from './vzory';
import { orthoBase } from './normalize';

export interface Split {
  stem: string;
  ending: string;
  /** true if the ending was found in the pattern's ending table */
  reliable: boolean;
}

function swapE(e: string): string {
  return e.replace(/ě/g, '\uE000').replace(/e/g, 'ě').replace(/\uE000/g, 'e');
}

export function splitEnding(
  form: string,
  lexeme: { vzor: Vzor; lemma: string },
  c: CaseNo,
  n: NumberKey,
): Split {
  const p = PATTERNS[lexeme.vzor];
  const candidates = Array.from(new Set([...p.endings[n][c - 1], ...p.splitEndings[n][c - 1]])).sort(
    (a, b) => b.length - a.length,
  );
  const lower = form.toLocaleLowerCase('cs');
  for (const e of candidates) {
    if (e === '') continue;
    if (lower.endsWith(e) || lower.endsWith(swapE(e))) {
      if (lower.length - e.length < 1) continue;
      return { stem: form.slice(0, form.length - e.length), ending: form.slice(form.length - e.length), reliable: true };
    }
  }
  if (candidates.includes('')) return { stem: form, ending: '', reliable: true };
  // fallback: longest common prefix with the lemma
  const l = lexeme.lemma.toLocaleLowerCase('cs');
  let i = 0;
  while (i < lower.length && i < l.length && lower[i] === l[i]) i++;
  return { stem: form.slice(0, i), ending: form.slice(i), reliable: false };
}

/** Stem of the lemma: lemma minus the pattern's Nom sg ending (Nom pl for pluralia tantum). */
export function lemmaStem(lexeme: { vzor: Vzor; lemma: string; only?: NumberKey }): string {
  const p = PATTERNS[lexeme.vzor];
  const n: NumberKey = lexeme.only === 'pl' ? 'pl' : 'sg';
  const l = lexeme.lemma.toLocaleLowerCase('cs');
  const ends = [...new Set([...p.endings[n][0], ...p.splitEndings[n][0]])].sort((a, b) => b.length - a.length);
  for (const e of ends) {
    if (e && (l.endsWith(e) || l.endsWith(swapE(e))) && l.length > e.length) return l.slice(0, l.length - e.length);
  }
  return l;
}

/** Does `form` end with any ending the pattern allows for this cell (ě~e)? */
export function hasPatternEnding(form: string, vzor: Vzor, c: CaseNo, n: NumberKey, stem: string): boolean {
  const p = PATTERNS[vzor];
  const f = orthoBase(form);
  const all = new Set([...p.endings[n][c - 1], ...p.splitEndings[n][c - 1]]);
  for (const e of all) {
    if (f === orthoBase(stem + e)) return true;
  }
  return false;
}
