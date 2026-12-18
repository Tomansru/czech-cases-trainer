/** Multiple-choice options (SPEC §8.3). */
import type { CaseNo, NumberKey } from './types';
import type { Rng } from './rng';
import { chance, shuffle, weightedPick } from './rng';
import { normalize } from './normalize';
import { allFormEntries, type Paradigm } from './lexeme';
import { splitEnding } from './endings';
import { PATTERNS } from './vzory';
import { russismCandidates } from './check';
import { areConfusable } from './confusables';

interface Cand {
  form: string;
  weight: number;
}

export interface DistractorGroups {
  A: Cand[];
  B: string[];
  R: string[];
}

export function distractorGroups(p: Paradigm, c: CaseNo, n: NumberKey): DistractorGroups {
  const correct = (p.forms[n][c - 1] ?? []).map(normalize);
  const entries = allFormEntries(p);
  const realForms = new Set(entries.map((e) => normalize(e.form)));
  const A = new Map<string, Cand>();
  for (const e of entries) {
    const key = normalize(e.form);
    if (correct.includes(key)) continue;
    const w = (e.case === c && e.number !== n) || areConfusable(c, n, e.case, e.number) ? 3 : 1;
    const prev = A.get(key);
    if (!prev || prev.weight < w) A.set(key, { form: e.form, weight: w });
  }
  const B: string[] = [];
  const main = p.forms[n][c - 1]?.[0];
  if (main) {
    const split = splitEnding(main, p, c, n);
    if (split.reliable) {
      for (const nb of PATTERNS[p.vzor].neighbours) {
        const e = PATTERNS[nb].endings[n][c - 1][0];
        const f = split.stem + e;
        const k = normalize(f);
        if (!realForms.has(k) && !correct.includes(k) && !B.some((x) => normalize(x) === k)) B.push(f);
      }
    }
  }
  const R = russismCandidates(p, c, n).filter((f) => !realForms.has(f) && !correct.includes(f));
  return { A: [...A.values()], B, R };
}

/**
 * 4 shuffled options (correct main form + 3 distractors), or null if 3 distinct distractors
 * cannot be found (e.g. stavení) — the task must then switch to input mode.
 */
export function buildChoices(p: Paradigm, c: CaseNo, n: NumberKey, rng: Rng): string[] | null {
  const cell = p.forms[n][c - 1] ?? [];
  if (cell.length === 0) return null;
  const { A, B, R } = distractorGroups(p, c, n);
  const chosen: string[] = [];
  const taken = new Set<string>(cell.map(normalize));
  const add = (f: string) => {
    const k = normalize(f);
    if (taken.has(k) || chosen.length >= 3) return false;
    taken.add(k);
    chosen.push(f);
    return true;
  };
  if (R.length && chance(rng, 0.7)) add(R[Math.floor(rng() * R.length)]);
  // up to 2 from A by weights
  let pool = A.slice();
  let fromA = 0;
  while (fromA < 2 && pool.length && chosen.length < 3) {
    const x = weightedPick(rng, pool, (q) => q.weight);
    pool = pool.filter((q) => q !== x);
    if (add(x.form)) fromA++;
  }
  for (const f of shuffle(rng, B)) add(f);
  for (const x of shuffle(rng, pool)) add(x.form);
  for (const f of R) add(f);
  if (chosen.length < 3) return null;
  return shuffle(rng, [cell[0], ...chosen]);
}
