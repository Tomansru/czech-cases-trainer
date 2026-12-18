import { describe, expect, it } from 'vitest';
import { LEVEL_SUPPORTS, changedSupportName, effectiveLevel, initialLevelState, levelRange, recordLevelResult, revealNext, supportsFor } from './hints';
import { progress } from './__fixtures__';
import type { Level, ScopeLevelState } from './types';

const st = (level: Level, window: boolean[] = []): ScopeLevelState => ({ level, auto: true, window });

describe('hint ladder (SPEC §6)', () => {
  it('each level removes supports monotonically', () => {
    for (let l = 2; l <= 6; l++) {
      const prev = LEVEL_SUPPORTS[(l - 1) as Level];
      const cur = LEVEL_SUPPORTS[l as Level];
      for (const k of Object.keys(cur) as (keyof typeof cur)[]) if (cur[k]) expect(prev[k]).toBe(true);
    }
  });

  it('ranges per stage', () => {
    expect(levelRange('m2:pán')).toEqual([1, 3]);
    expect(levelRange('m3:hrad')).toEqual([1, 4]);
    expect(levelRange('m4:all')).toEqual([2, 4]);
    expect(levelRange('m5')).toEqual([3, 6]);
    expect(levelRange('m6')).toEqual([4, 6]);
  });

  it('reveal order O5/O6 → O4 → O3 → O2 → O1 → give up', () => {
    let s = supportsFor(6);
    const order: string[][] = [];
    for (;;) {
      const r = revealNext(s);
      if (r.gaveUp) break;
      order.push(r.revealed);
      s = r.supports;
    }
    expect(order).toEqual([['trigger', 'gender'], ['caseName'], ['vzor'], ['table'], ['cell']]);
    expect(effectiveLevel(s)).toBe(1);
  });

  it('effectiveLevel after hints', () => {
    expect(effectiveLevel(supportsFor(4))).toBe(4);
    const r = revealNext(supportsFor(4)); // reveals caseName? no — L4 shows caseName: reveals vzor
    expect(r.revealed).toEqual(['vzor']);
    expect(effectiveLevel(r.supports)).toBe(3);
  });

  it('promotion: ≥8/10 and last 4 correct', () => {
    let s = st(1);
    let change = null;
    const seq = [true, false, true, true, true, true, true, true];
    for (const x of seq) ({ state: s, change } = recordLevelResult(s, 'm3:pán', x));
    expect(change).toBeNull(); // 7/8
    ({ state: s, change } = recordLevelResult(s, 'm3:pán', true)); // 8/9, last 4 ok
    expect(change).toMatchObject({ from: 1, to: 2, direction: 'up' });
    expect(s.window).toEqual([]);
  });

  it('demotion: ≥3 wrong in last 6; respects bounds', () => {
    let s = st(3);
    let change = null;
    for (const x of [true, false, true, false]) ({ state: s, change } = recordLevelResult(s, 'm3:pán', x));
    expect(change).toBeNull();
    ({ change } = recordLevelResult(s, 'm3:pán', false));
    expect(change).toMatchObject({ from: 3, to: 2, direction: 'down' });
    let low = st(1);
    for (let i = 0; i < 6; i++) ({ state: low } = recordLevelResult(low, 'm3:pán', false));
    expect(low.level).toBe(1);
    let high = st(3);
    for (let i = 0; i < 10; i++) ({ state: high } = recordLevelResult(high, 'm2:pán', true));
    expect(high.level).toBe(3);
  });

  it('manual level: no auto change', () => {
    const s: ScopeLevelState = { level: 2, auto: false, window: [] };
    let r = recordLevelResult(s, 'm3:pán', false);
    for (let i = 0; i < 6; i++) r = recordLevelResult(r.state, 'm3:pán', false);
    expect(r.state.level).toBe(2);
  });

  it('new scope starts one level higher when the junior scope is at max', () => {
    const p = progress();
    expect(initialLevelState('m3:pán', p).level).toBe(1);
    p.levels['m2:pán'] = { level: 3, auto: true, window: [] };
    expect(initialLevelState('m3:pán', p).level).toBe(2);
  });

  it('banner text', () => {
    expect(changedSupportName(2, 3)).toBe('таблица');
    expect(changedSupportName(6, 5)).toBe('триггер и род');
  });
});
