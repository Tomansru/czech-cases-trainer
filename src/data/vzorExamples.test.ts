import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { VZORY } from '../domain/cases';
import { buildDictionary } from '../domain/dictionary';
import { vzorExamples } from './vzorExamples';

const dict = buildDictionary(JSON.parse(readFileSync(resolve(import.meta.dirname, '../../public/data/nouns.json'), 'utf8')));

describe('vzorExamples (build-time constant from nouns.json)', () => {
  it('every pattern has 1–12 examples: the most frequent regular core nouns of that pattern', () => {
    for (const v of VZORY) {
      const ex = vzorExamples(v);
      expect(ex.length, v).toBeGreaterThan(0);
      expect(ex.length, v).toBeLessThanOrEqual(12);
      const expected = dict.byVzor[v]
        .filter((n) => n.tier === 1 && !n.irregular)
        .sort((a, b) => a.rank - b.rank)
        .slice(0, 12)
        .map((n) => n.lemma);
      expect(ex.map((e) => e.lemma), v).toEqual(expected);
    }
  });
});
