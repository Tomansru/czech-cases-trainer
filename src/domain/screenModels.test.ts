import { describe, expect, it } from 'vitest';
import { activityDays, coincidenceTags, hardTriggers, heatCell, isProgressEmpty, searchNouns, stageMastery, topConfusions } from './screenModels';
import { emptyProgress } from './progress';
import { applyEvents } from './progress';
import { PATTERNS } from './vzory';
import { indexNouns } from './dictionary';
import type { AnswerEvent, Noun } from './types';

const noun = (lemma: string, ru: string, rank: number): Noun => ({
  id: lemma, lemma, ru, rank, gender: 'mi', vzor: 'hrad', tags: [], irregular: false,
  forms: { sg: PATTERNS.hrad.forms.sg, pl: PATTERNS.hrad.forms.pl },
});
const dict = indexNouns([noun('stůl', 'стол', 5), noun('stolek', 'столик', 50), noun('dům', 'дом', 2)]);

describe('searchNouns', () => {
  it('finds by lemma ignoring diacritics, by Russian and prefers exact matches', () => {
    expect(searchNouns(dict, 'stul')[0].lemma).toBe('stůl');
    expect(searchNouns(dict, 'стол').map((n) => n.lemma)).toEqual(['stůl', 'stolek']);
    expect(searchNouns(dict, 'dum')).toHaveLength(1);
    expect(searchNouns(dict, '  ')).toEqual([]);
  });
  it('finds by an inflected form', () => {
    expect(searchNouns(dict, 'hradech').length).toBe(3);
  });
});

describe('coincidenceTags', () => {
  it('marks identical forms with the same letter', () => {
    const t = coincidenceTags(PATTERNS.město.forms);
    // město: Nom = Acc = Voc in sg
    expect(t.sg[0]).toBe(t.sg[3]);
    expect(t.sg[0]).toBe(t.sg[4]);
    expect(t.sg[0]).not.toBeNull();
    expect(t.sg[2]).toBeNull();
  });
});

describe('stats helpers', () => {
  const ev = (over: Partial<AnswerEvent>): AnswerEvent => ({
    layer: 'apply', key: 'pán|3|sg', correct: true, hinted: false, diacriticSlip: false, mode: 'input', effectiveLevel: 3, rtMs: 3000, countsAsAnswer: true, ...over,
  });
  it('empty progress is empty; stage mastery is zeros', () => {
    const p = emptyProgress('2026-01-01T00:00:00Z');
    expect(isProgressEmpty(p)).toBe(true);
    expect(stageMastery(p)).toEqual([0, 0, 0, 0, 0, 0, 0]);
    expect(activityDays(p, 20000, 30)).toHaveLength(30);
  });
  it('reads heat cells, confusions and triggers', () => {
    let p = emptyProgress('2026-01-01T00:00:00Z');
    p = applyEvents(p, [ev({}), ev({ correct: false }), ev({ layer: 'vzorPick', key: 'stroj', correct: false, chosen: 'hrad', mode: 'pick' }),
      ...[1, 2, 3].map(() => ev({ layer: 'recog', key: '3|sg', triggerKey: 'prep:k', mode: 'input' }))], 20000, '2026-01-02T00:00:00Z');
    const c = heatCell(p, 'apply', 'pán', 3, 'sg');
    expect(c.seen).toBe(2);
    expect(c.accuracy).toBe(0.5);
    expect(topConfusions(p)).toEqual([{ expected: 'stroj', chosen: 'hrad', count: 1 }]);
    expect(hardTriggers(p)).toEqual([]);
    expect(isProgressEmpty(p)).toBe(false);
    expect(activityDays(p, 20000, 3)[2].answers).toBe(6);
  });
});
