/** Validator of the E0.2 sentence pairs (and a cross-check against the real dictionary when it is present). */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { CASE_PAIRS, sameAsRussian } from './stage0';
import { splitEnding } from '../endings';
import { CASES } from '../cases';
import type { Noun } from '../types';

const NOUNS = resolve(import.meta.dirname, '../../../public/data/nouns.json');

describe('E0.2 pairs', () => {
  it('ids are unique', () => {
    expect(new Set(CASE_PAIRS.map((p) => p.id)).size).toBe(CASE_PAIRS.length);
  });

  it.each(CASE_PAIRS.map((p) => [p.id, p] as const))('%s is well-formed', (_id, p) => {
    expect(p.cs.split('{slot}').length).toBe(2);
    expect(p.ru.match(/\*\*[^*]+\*\*/g)?.length).toBe(1);
    expect(p.ru.split('**').length).toBe(3);
    expect(p.form.trim()).not.toBe('');
    expect(p.lemma.trim()).not.toBe('');
    expect(p.why.trim()).not.toBe('');
    if (!sameAsRussian(p)) expect(p.trap?.trim()).toBeTruthy();
    else expect(p.trap).toBeUndefined();
    if (p.case === 5) expect(sameAsRussian(p)).toBe(false);
    // the ending can be highlighted
    expect(splitEnding(p.form, p, p.case, p.number).reliable).toBe(true);
  });

  it('every case has ≥ 8 pairs, with both kinds where Russian has the case', () => {
    for (const c of CASES) {
      const of = CASE_PAIRS.filter((p) => p.case === c);
      expect(of.length, `${c}. pád`).toBeGreaterThanOrEqual(8);
      expect(of.some((p) => !sameAsRussian(p)), `${c}. pád trap`).toBe(true);
      if (c !== 5) expect(of.some(sameAsRussian), `${c}. pád same`).toBe(true);
    }
  });

  it('traps are 40–60 %', () => {
    const share = CASE_PAIRS.filter((p) => !sameAsRussian(p)).length / CASE_PAIRS.length;
    expect(share).toBeGreaterThanOrEqual(0.4);
    expect(share).toBeLessThanOrEqual(0.6);
  });

  it.skipIf(!existsSync(NOUNS))('forms and patterns agree with the dictionary', () => {
    const nouns = JSON.parse(readFileSync(NOUNS, 'utf8')) as Noun[];
    const byLemma = new Map(nouns.map((n) => [n.lemma.toLocaleLowerCase('cs'), n]));
    const bad: string[] = [];
    for (const p of CASE_PAIRS) {
      const n = byLemma.get(p.lemma.toLocaleLowerCase('cs'));
      if (!n) continue;
      const cell = n.forms[p.number][p.case - 1].map((f) => f.toLocaleLowerCase('cs'));
      if (!cell.includes(p.form.toLocaleLowerCase('cs')) || n.vzor !== p.vzor) bad.push(`${p.id}: ${p.form} (${p.vzor}) vs ${cell.join('/')} (${n.vzor})`);
    }
    expect(bad).toEqual([]);
  });
});
