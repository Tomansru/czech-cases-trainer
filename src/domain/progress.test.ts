import { describe, expect, it } from 'vitest';
import { applyEvents, currentStreak, resetStage, toggleStar } from './progress';
import { advancePortions, openPortion, portionCells, stage2Cells } from './portions';
import { dueCount, overallMastery, simpleMastered, vzorMastery } from './mastery';
import { NOW, TODAY, progress } from './__fixtures__';
import type { AnswerEvent, Box } from './types';
import { dayKey, dayIndexFromDate, dayIndexFromKey } from './dates';

const ev = (o: Partial<AnswerEvent>): AnswerEvent => ({
  layer: 'apply', key: 'pán|3|sg', correct: true, hinted: false, diacriticSlip: false, mode: 'input',
  effectiveLevel: 4, rtMs: 2000, countsAsAnswer: true, ...o,
});

describe('dates', () => {
  it('round-trips', () => {
    expect(dayKey(TODAY)).toBe('2026-12-18');
    expect(dayIndexFromKey('2026-12-18')).toBe(TODAY);
    expect(dayIndexFromDate(new Date(2026, 11, 18, 23, 59))).toBe(TODAY);
    expect(dayIndexFromDate(new Date(2026, 11, 18, 0, 1))).toBe(TODAY);
  });
});

describe('applyEvents', () => {
  it('updates units, days, simple stats, letters, confusion, triggers', () => {
    let p = progress();
    p = applyEvents(p, [
      ev({}),
      ev({ layer: 'simple', key: 'E1.1', letter: 'k', correct: false, mode: 'pick' }),
      ev({ layer: 'vzorPick', key: 'kost', chosen: 'píseň', correct: false, mode: 'pick', countsAsAnswer: false }),
      ev({ layer: 'recog', key: '2|sg', triggerKey: 'prep:bez', correct: false, mode: 'pick', countsAsAnswer: false }),
    ], TODAY, NOW);
    expect(p.units.apply['pán|3|sg'].box).toBe(1);
    expect(p.simple['E1.1']).toEqual({ recent: [false], seen: 1, correct: 0 });
    expect(p.letters.k).toEqual({ seen: 1, wrong: 1 });
    expect(p.confusion.kost).toEqual({ píseň: 1 });
    expect(p.triggers['prep:bez']).toEqual({ seen: 1, wrong: 1 });
    expect(p.days['2026-12-18']).toEqual({ answers: 2, correct: 1, ms: 4000 });
  });

  it('hard words: added on error, removed after 2 correct in a row; capped at 300', () => {
    let p = applyEvents(progress(), [ev({ correct: false, wordId: 'pes' })], TODAY, NOW);
    expect(p.hardWords.pes).toEqual({ wrong: 1, okStreak: 0, last: TODAY });
    p = applyEvents(p, [ev({ wordId: 'pes' })], TODAY, NOW);
    expect(p.hardWords.pes.okStreak).toBe(1);
    p = applyEvents(p, [ev({ wordId: 'pes' })], TODAY, NOW);
    expect(p.hardWords.pes).toBeUndefined();
    const many = Array.from({ length: 310 }, (_, i) => ev({ correct: false, wordId: `w${i}` }));
    p = applyEvents(progress(), many, TODAY, NOW);
    expect(Object.keys(p.hardWords)).toHaveLength(300);
  });

  it('day streak: counted at ≥10 answers, continues on consecutive days', () => {
    let p = progress();
    const ten = Array.from({ length: 10 }, () => ev({}));
    p = applyEvents(p, ten.slice(0, 9), TODAY, NOW);
    expect(p.streak.current).toBe(0);
    p = applyEvents(p, ten.slice(0, 1), TODAY, NOW);
    expect(p.streak).toEqual({ current: 1, best: 1, lastDay: '2026-12-18' });
    p = applyEvents(p, ten, TODAY + 1, NOW);
    expect(p.streak.current).toBe(2);
    expect(currentStreak(p, TODAY + 2)).toBe(2);
    expect(currentStreak(p, TODAY + 3)).toBe(0);
    p = applyEvents(p, ten, TODAY + 5, NOW);
    expect(p.streak).toMatchObject({ current: 1, best: 2 });
  });

  it('diacritic slips counter, immutability', () => {
    const p0 = progress();
    const p = applyEvents(p0, [ev({ diacriticSlip: true })], TODAY, NOW);
    expect(p.diacriticSlips).toBe(1);
    expect(p0.diacriticSlips).toBe(0);
    expect(p0.units.apply).toEqual({});
  });

  it('star toggling and stage reset', () => {
    let p = toggleStar(progress(), 'pes');
    expect(p.starred).toEqual(['pes']);
    p = toggleStar(p, 'pes');
    expect(p.starred).toEqual([]);
    p = applyEvents(progress(), [ev({ layer: 'pattern', key: 'pán|1|sg' }), ev({})], TODAY, NOW);
    p.levels['m2:pán'] = { level: 2, auto: true, window: [] };
    const r = resetStage(p, 2);
    expect(r.units.pattern).toEqual({});
    expect(r.units.apply).not.toEqual({});
    expect(r.levels['m2:pán']).toBeUndefined();
  });
});

describe('portions', () => {
  it('cells by portion', () => {
    expect(portionCells(1)).toHaveLength(3);
    expect(portionCells(3)).toHaveLength(7);
    expect(portionCells(6)).toHaveLength(14);
    expect(stage2Cells(progress(), 'pán', ['pl'], false)).toHaveLength(7);
  });
  it('opens the next portion when all cells have box ≥ 2', () => {
    let p = progress();
    expect(openPortion(p, 'pán')).toBe(1);
    for (const c of ['1|sg', '4|sg', '2|sg']) p.units.pattern[`pán|${c}`] = { box: 2 as Box, due: 0, last: 0, seen: 2, correct: 2, wrong: 0, streak: 2, ema: 1 };
    p = advancePortions(p, 'pán');
    expect(openPortion(p, 'pán')).toBe(2);
    expect(advancePortions(p, 'pán')).toBe(p);
  });
});

describe('mastery aggregates', () => {
  it('counts', () => {
    const p = progress();
    p.units.apply['pán|1|sg'] = { box: 4, due: TODAY - 1, last: 0, seen: 5, correct: 5, wrong: 0, streak: 5, ema: 1 };
    p.units.pattern['pán|1|sg'] = { box: 1, due: TODAY + 1, last: 0, seen: 1, correct: 1, wrong: 0, streak: 1, ema: 1 };
    expect(vzorMastery(p, 'apply', 'pán')).toBeCloseTo(1 / 14);
    expect(overallMastery(p)).toBeCloseTo(1 / 196);
    expect(dueCount(p, TODAY)).toBe(1);
    p.simple['E0.1'] = { recent: Array(20).fill(true), seen: 20, correct: 20 };
    expect(simpleMastered(p, 'E0.1')).toBe(true);
  });
});
