import { describe, expect, it } from 'vitest';
import { generateStage0 } from './stage0';
import { createRng } from '../rng';
import { progress, settings } from '../__fixtures__';
import type { GenContext } from './context';
import type { ClassifyTask, Progress } from '../types';
import { CASE_PAIRS, pairStatKey, sameAsRussian } from '../data/stage0';
import { evalClassify } from '../evaluate';

const ctx = (p: Progress): GenContext => ({
  config: { stage: 0 }, progress: p, settings: settings(), dict: null, templates: null,
  today: 0, history: [], seq: 1, memo: {}, newUsed: 0, newLimit: 0, origin: 'main',
});

function share(p: Progress): { e01: number; other: string[] } {
  const rng = createRng(7);
  let e01 = 0;
  const other: string[] = [];
  for (let i = 0; i < 2000; i++) {
    const t = generateStage0(ctx(p), rng, 'auto').task;
    if (t.exercise === 'E0.1') e01++;
    else if (t.exercise !== 'E0.2') other.push(t.exercise);
  }
  return { e01: e01 / 2000, other };
}

describe('stage 0 auto mix', () => {
  it('E0.1 dominates (~70%) until mastered, then E0.2 (~60%); nothing else', () => {
    const fresh = share(progress());
    expect(fresh.other).toEqual([]);
    expect(fresh.e01).toBeGreaterThan(0.65);
    expect(fresh.e01).toBeLessThan(0.75);
    const p = progress();
    p.simple['E0.1'] = { recent: Array(20).fill(true), seen: 20, correct: 20 };
    const mastered = share(p);
    expect(mastered.other).toEqual([]);
    expect(mastered.e01).toBeGreaterThan(0.35);
    expect(mastered.e01).toBeLessThan(0.45);
  });
});

describe('E0.2 pick', () => {
  const run = (p: Progress, n: number, seed = 3) => {
    const rng = createRng(seed);
    const history: GenContext['history'][number][] = [];
    const out: ClassifyTask[] = [];
    for (let i = 0; i < n; i++) {
      const t = generateStage0({ ...ctx(p), history, seq: i }, rng, 'E0.2').task as ClassifyTask;
      out.push(t);
      history.push({ seq: i, exercise: 'E0.2', case: t.pair!.case, templateId: t.pair!.id });
    }
    return out;
  };

  it('carries the pair, a bracketed prompt and the case as the answer', () => {
    const [t] = run(progress(), 1);
    expect(t.pair).toBeDefined();
    expect(t.subject?.text).toMatch(/\[[^\]]+\]/);
    expect(t.correct).toEqual([String(t.pair!.case)]);
    expect(t.statKey).toBe('E0.2');
  });

  it('no sentence repeats until the list is exhausted; no case twice in a row; ~half traps', () => {
    const ts = run(progress(), CASE_PAIRS.length);
    const ids = ts.map((t) => t.pair!.id);
    expect(new Set(ids).size).toBe(CASE_PAIRS.length);
    for (let i = 1; i < ts.length; i++) {
      if (ts[i].pair!.case === ts[i - 1].pair!.case) {
        // allowed only when nothing else was left
        expect(i).toBeGreaterThan(CASE_PAIRS.length - 10);
      }
    }
    const many = run(progress(), 400, 11);
    const traps = many.filter((t) => !sameAsRussian(t.pair!)).length / many.length;
    expect(traps).toBeGreaterThan(0.4);
    expect(traps).toBeLessThan(0.6);
  });

  it('sentences with past mistakes come more often', () => {
    const p = progress();
    p.simple[pairStatKey('c2-zeptat')] = { recent: Array(5).fill(false), seen: 5, correct: 0 };
    const count = (pp: Progress) => {
      let n = 0;
      for (let s = 1; s <= 300; s++) {
        const t = generateStage0(ctx(pp), createRng(s), 'E0.2').task as ClassifyTask;
        if (t.pair!.id === 'c2-zeptat') n++;
      }
      return n;
    };
    expect(count(p)).toBeGreaterThan(count(progress()));
  });

  it('the answer records a per-sentence stat next to E0.2', () => {
    const [t] = run(progress(), 1);
    const r = evalClassify(t, { kind: 'option', value: t.correct[0] }, { settings: settings(), dict: null, effectiveLevel: 1, rtMs: 1000, gaveUp: false } as never);
    expect(r.events.map((e) => e.key)).toEqual(['E0.2', pairStatKey(t.pair!.id)]);
    expect(r.events.filter((e) => e.countsAsAnswer)).toHaveLength(1);
  });
});
