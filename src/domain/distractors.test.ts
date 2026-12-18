import { describe, expect, it } from 'vitest';
import { buildChoices, distractorGroups } from './distractors';
import { patternParadigm } from './lexeme';
import { createRng } from './rng';
import { fixtureDict, noun } from './__fixtures__';
import { CASES } from './cases';
import { normalize } from './normalize';

describe('distractors (SPEC §8.3)', () => {
  it('always 3 unique distractors different from the correct variants', () => {
    const dict = fixtureDict();
    const rng = createRng(1);
    let built = 0;
    for (const n of dict.nouns)
      for (const num of ['sg', 'pl'] as const)
        for (const c of CASES) {
          const cell = n.forms[num][c - 1];
          if (!cell.length) continue;
          const o = buildChoices(n, c, num, rng);
          if (!o) continue;
          built++;
          expect(o).toHaveLength(4);
          expect(new Set(o.map(normalize)).size).toBe(4);
          expect(o.filter((x) => cell.includes(x))).toEqual([cell[0]]);
        }
    expect(built).toBeGreaterThan(500);
  });
  it('degenerate paradigm (stavení-like) → null in cells with too few distinct forms', () => {
    const p = patternParadigm('stavení');
    // stavení has only 4 distinct forms; sg nominative needs 3 distractors from {stavením, staveních, staveními} + B/R
    const res = CASES.map((c) => buildChoices(p, c, 'sg', createRng(3)));
    expect(res.every((r) => r === null || r.length === 4)).toBe(true);
    const fake = { ...p, forms: { sg: p.forms.sg.map(() => ['x']), pl: p.forms.pl.map(() => ['x']) } };
    expect(buildChoices(fake, 1, 'sg', createRng(1))).toBeNull();
  });
  it('is deterministic for a fixed seed', () => {
    const a = buildChoices(noun('student'), 7, 'pl', createRng(99));
    const b = buildChoices(noun('student'), 7, 'pl', createRng(99));
    expect(a).toEqual(b);
  });
  it('groups: A weighs confusable cells, B uses neighbours, R russisms', () => {
    const g = distractorGroups(noun('student'), 4, 'pl');
    const a2 = g.A.find((x) => x.form === 'studentů');
    expect(a2?.weight).toBe(3);
    expect(g.R).toEqual([]);
    const g7 = distractorGroups(noun('student'), 7, 'pl');
    expect(g7.R).toContain('studentami');
    const gb = distractorGroups(noun('student'), 7, 'sg');
    expect(gb.B.length).toBeGreaterThan(0);
  });
  it('includes the russism most of the time', () => {
    let hits = 0;
    for (let s = 0; s < 200; s++) if (buildChoices(noun('student'), 7, 'pl', createRng(s))!.includes('studentami')) hits++;
    expect(hits).toBeGreaterThan(110);
  });
});
