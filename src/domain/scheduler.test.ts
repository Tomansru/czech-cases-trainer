import { describe, expect, it } from 'vitest';
import { newUnitLimit, pickUnit, pickWord, wordWeight } from './scheduler';
import { createRng } from './rng';
import { newUnit, priority } from './srs';
import { noun, progress } from './__fixtures__';
import type { UnitState } from './types';

const T = 100;

describe('scheduler (SPEC §10.4)', () => {
  it('new-unit limit', () => {
    expect(newUnitLimit(20)).toBe(6);
    expect(newUnitLimit(10)).toBe(3);
    expect(newUnitLimit(0, 20)).toBe(12);
  });

  it('new units get priority 0 once the limit is used up (if others exist)', () => {
    const states: Record<string, UnitState> = { old: { ...newUnit(), box: 3, due: T + 5, seen: 3, ema: 1 } };
    const rng = createRng(1);
    for (let i = 0; i < 200; i++)
      expect(pickUnit(rng, ['new1', 'new2', 'old'], states, { today: T, recent: [], newUsed: 6, newLimit: 6 })).toBe('old');
    // only new units left → still chosen
    expect(pickUnit(rng, ['new1'], states, { today: T, recent: [], newUsed: 6, newLimit: 6 })).toBe('new1');
  });

  it('no unit from the last 2 tasks (unless nothing else)', () => {
    const rng = createRng(2);
    for (let i = 0; i < 200; i++) {
      const k = pickUnit(rng, ['a', 'b', 'c'], {}, { today: T, recent: ['x', 'a', 'b'], newUsed: 0, newLimit: 6 });
      expect(k).toBe('c');
    }
    expect(pickUnit(rng, ['a'], {}, { today: T, recent: ['a'], newUsed: 0, newLimit: 6 })).toBe('a');
    expect(pickUnit(rng, [], {}, { today: T, recent: [], newUsed: 0, newLimit: 6 })).toBeNull();
  });

  it('distribution follows priority (10 000 samples)', () => {
    const states: Record<string, UnitState> = {
      due: { ...newUnit(), box: 2, due: T, seen: 4, ema: 0.5 },
      fresh: newUnit(),
      later: { ...newUnit(), box: 4, due: T + 5, seen: 9, ema: 1 },
    };
    const keys = ['due', 'fresh', 'later'];
    const pr = keys.map((k) => priority(states[k].seen ? states[k] : undefined, T));
    const total = pr.reduce((a, b) => a + b, 0);
    const counts: Record<string, number> = { due: 0, fresh: 0, later: 0 };
    const rng = createRng(3);
    const N = 10000;
    for (let i = 0; i < N; i++) counts[pickUnit(rng, keys, states, { today: T, recent: [], newUsed: 0, newLimit: 99 })!]++;
    keys.forEach((k, i) => expect(counts[k] / N).toBeCloseTo(pr[i] / total, 1));
  });

  it('word weights', () => {
    const p = progress();
    const pes = noun('pes');
    expect(wordWeight(pes, { progress: p, usedInSession: new Set() })).toBeCloseTo(1.5);
    p.hardWords.pes = { wrong: 1, okStreak: 0, last: T };
    p.starred.push('pes');
    expect(wordWeight(pes, { progress: p, usedInSession: new Set() })).toBeCloseTo(13.5);
    expect(wordWeight(pes, { progress: p, usedInSession: new Set(['pes']) })).toBeCloseTo(13.5 * 0.05);
    expect(pickWord(createRng(1), [], { progress: p, usedInSession: new Set() })).toBeNull();
  });
});
