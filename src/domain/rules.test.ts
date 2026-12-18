import { describe, expect, it } from 'vitest';
import { detectRules, rulesForFeedback } from './rules';
import { noun } from './__fixtures__';
import { patternParadigm } from './lexeme';
import { VZORY, CASES } from './cases';
import type { CaseNo, NumberKey } from './types';

const has = (id: string, c: CaseNo, n: NumberKey, rule: string) => expect(detectRules(noun(id), c, n, { onError: true })).toContain(rule);
const hasNot = (id: string, c: CaseNo, n: NumberKey, rule: string) => expect(detectRules(noun(id), c, n, { onError: true })).not.toContain(rule);

describe('detectRules (SPEC §9.3)', () => {
  it('variant', () => {
    has('pán', 3, 'sg', 'variant');
    has('město', 6, 'sg', 'variant');
    hasNot('žena', 2, 'sg', 'variant');
  });
  it('fleeting-e', () => {
    has('pes', 2, 'sg', 'fleeting-e');
    has('otec', 2, 'sg', 'fleeting-e');
    has('píseň', 2, 'sg', 'fleeting-e');
    has('sestra', 2, 'pl', 'fleeting-e');
    has('okno', 2, 'pl', 'fleeting-e');
    has('jablko', 2, 'pl', 'fleeting-e');
    hasNot('student', 2, 'sg', 'fleeting-e');
    hasNot('učitel', 2, 'sg', 'fleeting-e');
    hasNot('les', 2, 'sg', 'fleeting-e');
    hasNot('pes', 1, 'sg', 'fleeting-e');
  });
  it('u-o', () => {
    has('dům', 2, 'sg', 'u-o');
    has('stůl', 7, 'sg', 'u-o');
    hasNot('dům', 1, 'sg', 'u-o');
  });
  it('vowel-short', () => {
    has('pán', 5, 'sg', 'vowel-short');
    hasNot('káva', 2, 'pl', 'vowel-short'); // káva → káv keeps the long vowel
    hasNot('pán', 2, 'sg', 'vowel-short');
  });
  it('pal-loc-sg-f', () => {
    has('Praha', 6, 'sg', 'pal-loc-sg-f');
    has('kniha', 3, 'sg', 'pal-loc-sg-f');
    has('sestra', 6, 'sg', 'pal-loc-sg-f');
    hasNot('škola', 6, 'sg', 'pal-loc-sg-f');
  });
  it('e-vs-ě', () => {
    has('káva', 3, 'sg', 'e-vs-ě');
    has('škola', 6, 'sg', 'e-vs-ě');
    has('auto', 6, 'sg', 'e-vs-ě');
    hasNot('Praha', 6, 'sg', 'e-vs-ě');
  });
  it('pal-nom-pl-ma', () => {
    has('kluk', 1, 'pl', 'pal-nom-pl-ma');
    has('doktor', 1, 'pl', 'pal-nom-pl-ma');
    hasNot('student', 1, 'pl', 'pal-nom-pl-ma');
  });
  it('pal-loc-pl', () => {
    has('kluk', 6, 'pl', 'pal-loc-pl');
    has('park', 6, 'pl', 'pal-loc-pl');
    has('kolega', 6, 'pl', 'pal-loc-pl');
    hasNot('student', 6, 'pl', 'pal-loc-pl');
  });
  it('dat-loc-ovi', () => {
    has('bratr', 3, 'sg', 'dat-loc-ovi');
    has('učitel', 6, 'sg', 'dat-loc-ovi');
    hasNot('hrad', 3, 'sg', 'dat-loc-ovi');
  });
  it('gen-a-mi', () => {
    has('les', 2, 'sg', 'gen-a-mi');
    has('oběd', 2, 'sg', 'gen-a-mi');
    hasNot('obchod', 2, 'sg', 'gen-a-mi');
  });
  it('loc-e-vs-u', () => {
    has('obchod', 6, 'sg', 'loc-e-vs-u');
    has('park', 6, 'sg', 'loc-e-vs-u');
    hasNot('žena', 6, 'sg', 'loc-e-vs-u');
  });
  it('nom-pl-ove / nom-pl-e', () => {
    has('kolega', 1, 'pl', 'nom-pl-ove');
    has('otec', 1, 'pl', 'nom-pl-ove');
    has('učitel', 1, 'pl', 'nom-pl-e');
    has('turista', 5, 'pl', 'nom-pl-e');
    hasNot('student', 1, 'pl', 'nom-pl-ove');
  });
  it('vocative rules', () => {
    has('kluk', 5, 'sg', 'voc-u');
    hasNot('park', 5, 'sg', 'voc-u'); // Mi: -u is the regular hrad ending
    has('bratr', 5, 'sg', 'voc-ře');
    has('Petr', 5, 'sg', 'voc-ře');
    hasNot('doktor', 5, 'sg', 'voc-ře');
    has('otec', 5, 'sg', 'voc-če');
  });
  it('gen-pl-zero', () => {
    has('ulice', 2, 'pl', 'gen-pl-zero');
    has('letiště', 2, 'pl', 'gen-pl-zero');
    hasNot('restaurace', 2, 'pl', 'gen-pl-zero');
  });
  it('error-only rules', () => {
    expect(detectRules(noun('student'), 4, 'pl')).not.toContain('acc-pl-ma');
    has('student', 4, 'pl', 'acc-pl-ma');
    has('auto', 7, 'pl', 'ins-pl-ma');
    hasNot('žena', 7, 'pl', 'ins-pl-ma');
  });
  it('irregular', () => {
    has('člověk', 1, 'pl', 'irregular');
    has('člověk', 5, 'sg', 'irregular');
    has('muzeum', 2, 'sg', 'irregular');
    hasNot('student', 2, 'sg', 'irregular');
    hasNot('kotě', 1, 'pl', 'irregular');
    hasNot('skříň', 2, 'sg', 'irregular');
  });
  it('no false alternation/irregular rules on pattern words (except pane)', () => {
    const alternation = ['fleeting-e', 'u-o', 'pal-loc-sg-f', 'pal-nom-pl-ma', 'pal-loc-pl', 'pal-loc-sg-m', 'irregular', 'voc-u', 'voc-ře', 'voc-če', 'gen-pl-zero', 'gen-a-mi'];
    for (const v of VZORY)
      for (const n of ['sg', 'pl'] as const)
        for (const c of CASES) {
          const ids = detectRules(patternParadigm(v), c, n);
          const bad = ids.filter((r) => alternation.includes(r) || (r === 'vowel-short' && !(v === 'pán' && c === 5)));
          // píseň: the fleeting e is real for the pattern word itself
          const allowed = v === 'píseň' ? bad.filter((r) => r !== 'fleeting-e') : bad;
          expect(allowed, `${v} ${c} ${n}`).toEqual([]);
        }
  });
  it('rulesForFeedback: max 2, variant last', () => {
    const r = rulesForFeedback(['variant', 'dat-loc-ovi']);
    expect(r.map((x) => x.id)).toEqual(['dat-loc-ovi', 'variant']);
    expect(rulesForFeedback(['variant', 'fleeting-e', 'u-o', 'dat-loc-ovi'])).toHaveLength(2);
  });
});
