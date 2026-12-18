import { describe, expect, it } from 'vitest';
import { lemmaStem, splitEnding } from './endings';
import { noun } from './__fixtures__';

describe('splitEnding (SPEC §9.2)', () => {
  it('regular', () => {
    expect(splitEnding('studentovi', noun('student'), 3, 'sg')).toEqual({ stem: 'student', ending: 'ovi', reliable: true });
    expect(splitEnding('ženami', { vzor: 'žena', lemma: 'žena' }, 7, 'pl')).toEqual({ stem: 'žen', ending: 'ami', reliable: true });
    expect(splitEnding('pánové', { vzor: 'pán', lemma: 'pán' }, 1, 'pl')).toEqual({ stem: 'pán', ending: 'ové', reliable: true });
  });
  it('alternation', () => {
    expect(splitEnding('Praze', noun('Praha'), 6, 'sg')).toEqual({ stem: 'Praz', ending: 'e', reliable: true });
    expect(splitEnding('klucích', noun('kluk'), 6, 'pl')).toEqual({ stem: 'kluc', ending: 'ích', reliable: true });
  });
  it('fleeting e', () => {
    expect(splitEnding('psa', noun('pes'), 2, 'sg')).toEqual({ stem: 'ps', ending: 'a', reliable: true });
    expect(splitEnding('písně', noun('píseň'), 2, 'sg')).toEqual({ stem: 'písn', ending: 'ě', reliable: true });
  });
  it('zero ending', () => {
    expect(splitEnding('žen', { vzor: 'žena', lemma: 'žena' }, 2, 'pl')).toEqual({ stem: 'žen', ending: '', reliable: true });
    expect(splitEnding('ulic', noun('ulice'), 2, 'pl')).toEqual({ stem: 'ulic', ending: '', reliable: true });
  });
  it('ě ~ e equivalence', () => {
    expect(splitEnding('škole', noun('škola'), 3, 'sg')).toEqual({ stem: 'škol', ending: 'e', reliable: true });
  });
  it('unreliable fallback', () => {
    const r = splitEnding('lidmi', noun('člověk'), 7, 'pl');
    expect(r.reliable).toBe(false);
  });
  it('lemmaStem', () => {
    expect(lemmaStem(noun('žena'))).toBe('žen');
    expect(lemmaStem(noun('kuře'))).toBe('kuř');
    expect(lemmaStem(noun('nádraží'))).toBe('nádraž');
    expect(lemmaStem(noun('dveře'))).toBe('dveř');
    expect(lemmaStem(noun('hrad'))).toBe('hrad');
  });
});
