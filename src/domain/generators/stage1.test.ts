import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildDictionary } from '../dictionary';
import { expectedVzor, finalConsonant } from '../consonants';
import { emptyProgress } from '../progress';
import { createRng } from '../rng';
import type { ClassifyTask, ExerciseId } from '../types';
import { generateStage1 } from './stage1';
import type { GenContext, HistoryEntry } from './context';

const dict = buildDictionary(JSON.parse(readFileSync(resolve(import.meta.dirname, '../../../public/data/nouns.json'), 'utf8')));

function run(exercise: ExerciseId, n: number): ClassifyTask[] {
  const rng = createRng(7);
  const out: ClassifyTask[] = [];
  const history: HistoryEntry[] = [];
  for (let seq = 0; seq < n; seq++) {
    const ctx: GenContext = {
      config: { stage: 1, exercise }, progress: emptyProgress('2026-12-18T00:00:00Z'), dict, templates: null,
      today: 20805, history, seq, memo: {}, newUsed: 0, newLimit: 6, origin: 'main',
    };
    const r = generateStage1(ctx, rng, exercise);
    if (!r) throw new Error(`no task for ${exercise}`);
    const t = r.task as ClassifyTask;
    out.push(t);
    history.push({ seq, exercise, wordId: t.lexeme?.id });
  }
  return out;
}

describe('stage 1 on the real dictionary', () => {
  for (const ex of ['E1.3', 'E1.4'] as ExerciseId[]) {
    it(`${ex}: every task can be solved from what is shown`, () => {
      for (const t of run(ex, 600)) {
        const lx = t.lexeme!;
        if (t.genitive) {
          // the genitive is given exactly where the base form cannot decide
          expect(lx.gender === 'f' ? finalConsonant(lx.lemma) !== null : /[eě]$/.test(lx.lemma)).toBe(true);
        } else {
          expect(expectedVzor(lx.gender, lx.lemma)).toBe(t.correct[0]);
        }
      }
    });
  }

  it('E1.5 keeps the traps and gives no genitive', () => {
    const tasks = run('E1.5', 300);
    expect(tasks.every((t) => !t.genitive)).toBe(true);
    expect(tasks.some((t) => expectedVzor(t.lexeme!.gender, t.lexeme!.lemma) !== t.correct[0])).toBe(true);
  });

  it('E1.4 does not cycle through a handful of words for rare patterns', () => {
    const words = new Set(run('E1.4', 600).filter((t) => t.correct[0] === 'soudce').map((t) => t.lexeme!.lemma));
    expect(words.size).toBeGreaterThanOrEqual(12);
  });
});
