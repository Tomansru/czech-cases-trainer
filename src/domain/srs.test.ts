import { describe, expect, it } from 'vitest';
import { INTERVALS, boxCap, newUnit, priority, updateUnit, isAutomatic } from './srs';
import type { UnitState } from './types';

const T = 100;
const ans = (o: Partial<Parameters<typeof updateUnit>[1]> = {}) => ({
  layer: 'apply' as const, correct: true, mode: 'input' as const, effectiveLevel: 5 as const,
  hinted: false, diacriticSlip: false, rtMs: 3000, today: T, ...o,
});

describe('srs (SPEC §10)', () => {
  it('intervals', () => expect([...INTERVALS]).toEqual([0, 0, 1, 3, 7, 21]));

  it('box caps', () => {
    expect(boxCap('apply', 'choice', 5)).toBe(2);
    expect(boxCap('pattern', 'grid', 3)).toBe(2);
    expect(boxCap('pattern', 'input', 2)).toBe(2);
    expect(boxCap('pattern', 'input', 3)).toBe(5);
    expect(boxCap('apply', 'input', 3)).toBe(4);
    expect(boxCap('apply', 'input', 4)).toBe(5);
    expect(boxCap('recog', 'pick', 1)).toBe(5);
    expect(boxCap('vzorPick', 'pick', 1)).toBe(5);
  });

  it('box transitions: new → 1 → 2 (same day) → 3 only when due', () => {
    let u = updateUnit(undefined, ans());
    expect(u).toMatchObject({ box: 1, due: T, seen: 1, correct: 1, ema: 1 });
    u = updateUnit(u, ans());
    expect(u).toMatchObject({ box: 2, due: T + 1 });
    u = updateUnit(u, ans()); // not due yet → stays 2
    expect(u.box).toBe(2);
    u = updateUnit(u, ans({ today: T + 1 }));
    expect(u).toMatchObject({ box: 3, due: T + 1 + 3 });
  });

  it('wrong answer: box − 2 (min 1), due today, streak reset', () => {
    const u: UnitState = { ...newUnit(), box: 4, due: T, seen: 5, correct: 5, streak: 5, ema: 1 };
    const w = updateUnit(u, ans({ correct: false }));
    expect(w).toMatchObject({ box: 2, due: T, streak: 0, wrong: 1 });
    expect(updateUnit({ ...u, box: 1 }, ans({ correct: false })).box).toBe(1);
    expect(w.ema).toBeCloseTo(0.7);
  });

  it('hinted / diacritic slip do not promote', () => {
    const u: UnitState = { ...newUnit(), box: 2, due: T, seen: 3, correct: 3, ema: 1 };
    expect(updateUnit(u, ans({ hinted: true })).box).toBe(2);
    expect(updateUnit(u, ans({ diacriticSlip: true })).box).toBe(2);
    expect(updateUnit(u, ans()).box).toBe(3);
  });

  it('cap does not lower an achieved box', () => {
    const u: UnitState = { ...newUnit(), box: 4, due: T, seen: 3, correct: 3, ema: 1 };
    expect(updateUnit(u, ans({ mode: 'choice' })).box).toBe(4);
    const v: UnitState = { ...newUnit(), box: 2, due: T, seen: 3, correct: 3, ema: 1 };
    expect(updateUnit(v, ans({ mode: 'choice' })).box).toBe(2);
  });

  it('rtEma only for input', () => {
    let u = updateUnit(undefined, ans({ rtMs: 4000 }));
    expect(u.rtEma).toBe(4000);
    u = updateUnit(u, ans({ rtMs: 2000 }));
    expect(u.rtEma).toBeCloseTo(3400);
    expect(updateUnit(undefined, ans({ mode: 'choice' })).rtEma).toBeUndefined();
  });

  it('priority', () => {
    expect(priority(undefined, T)).toBe(1);
    const due: UnitState = { ...newUnit(), box: 2, due: T - 3, seen: 4, ema: 0.5 };
    expect(priority(due, T)).toBeCloseTo((3 + 0.9 + 1.2) * 2);
    const notDue: UnitState = { ...due, due: T + 2, ema: 1 };
    expect(priority(notDue, T)).toBeCloseTo(0.2);
    const veryOverdue: UnitState = { ...due, due: T - 30, ema: 1 };
    expect(priority(veryOverdue, T)).toBeCloseTo(3 + 2.1 + 1.2);
  });

  it('automatism', () => {
    expect(isAutomatic({ ...newUnit(), box: 5, rtEma: 5000 })).toBe(true);
    expect(isAutomatic({ ...newUnit(), box: 5, rtEma: 7000 })).toBe(false);
  });
});
