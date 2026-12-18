import { describe, expect, it } from 'vitest';
import { checkForm, isAccepted } from './check';
import { normalize, stripDiacritics } from './normalize';
import { patternParadigm } from './lexeme';
import { noun } from './__fixtures__';

const ruze = patternParadigm('růže');
const pan = patternParadigm('pán');

describe('normalize', () => {
  it('trims, lowercases, collapses spaces, strips final punctuation', () => {
    expect(normalize('  Pánovi!  ')).toBe('pánovi');
    expect(normalize('bez   kávy.')).toBe('bez kávy');
    expect(normalize('Ženě?')).toBe('ženě');
    expect(normalize('a’b`c')).toBe("a'b'c");
  });
  it('handles decomposed input (NFD → NFC)', () => {
    expect(normalize('ru\u030Aže')).toBe('růže');
  });
  it('stripDiacritics', () => {
    expect(stripDiacritics('příliš žluťoučký kůň')).toBe('prilis zlutoucky kun');
  });
});

describe('checkForm (SPEC §8.2)', () => {
  it('empty', () => {
    expect(checkForm('  ', ['pánovi'], { paradigm: pan, case: 3, number: 'sg' })).toEqual({ kind: 'empty' });
  });
  it('correct ignoring case and spaces; any variant', () => {
    expect(checkForm(' PÁNOVI ', pan.forms.sg[2], { paradigm: pan, case: 3, number: 'sg' })).toEqual({ kind: 'correct', variantIndex: 0 });
    expect(checkForm('pánu', pan.forms.sg[2], { paradigm: pan, case: 3, number: 'sg' })).toEqual({ kind: 'correct', variantIndex: 1 });
  });
  it('missing diacritics → diacritics verdict', () => {
    const v = checkForm('panu', pan.forms.pl[1], { paradigm: pan, case: 2, number: 'pl' });
    // "panu" strips to the same as pánů but also pánu (dat sg) — length matters
    expect(v.kind).toBe('wrong');
    const v2 = checkForm('panem', pan.forms.sg[6], { paradigm: pan, case: 7, number: 'sg' });
    expect(v2).toEqual({ kind: 'diacritics', expected: 'pánem' });
    expect(isAccepted(v2, true)).toBe(true);
    expect(isAccepted(v2, false)).toBe(false);
  });
  it('lengthMatters: růži / růží', () => {
    expect(checkForm('ruzi', ruze.forms.sg[6], { paradigm: ruze, case: 7, number: 'sg' })).toEqual({ kind: 'wrong', reason: 'lengthMatters' });
  });
  it('otherCell: typed form of another cell (even with diacritics stripped-equal)', () => {
    const v = checkForm('růži', ruze.forms.sg[6], { paradigm: ruze, case: 7, number: 'sg' });
    expect(v.kind).toBe('wrong');
    if (v.kind === 'wrong') {
      expect(v.reason).toBe('otherCell');
      expect(v.cells).toEqual([{ case: 3, number: 'sg' }, { case: 4, number: 'sg' }, { case: 6, number: 'sg' }]);
    }
    const v2 = checkForm('pánů', pan.forms.pl[3], { paradigm: pan, case: 4, number: 'pl' });
    expect(v2).toMatchObject({ kind: 'wrong', reason: 'otherCell', cells: [{ case: 2, number: 'pl' }] });
  });
  it('russism', () => {
    expect(checkForm('pánami', pan.forms.pl[6], { paradigm: pan, case: 7, number: 'pl' })).toEqual({ kind: 'wrong', reason: 'russism' });
    const mesto = patternParadigm('město');
    expect(checkForm('městach', mesto.forms.pl[5], { paradigm: mesto, case: 6, number: 'pl' })).toEqual({ kind: 'wrong', reason: 'russism' });
    const zena = patternParadigm('žena');
    expect(checkForm('ženoj', zena.forms.sg[6], { paradigm: zena, case: 7, number: 'sg' })).toEqual({ kind: 'wrong', reason: 'russism' });
  });
  it('unknown', () => {
    expect(checkForm('xyz', pan.forms.sg[0], { paradigm: pan, case: 1, number: 'sg' })).toEqual({ kind: 'wrong', reason: 'unknown' });
  });
  it('accepts the preposition typed together with the form', () => {
    const kava = noun('káva');
    expect(checkForm('bez kávy', kava.forms.sg[1], { paradigm: kava, case: 2, number: 'sg', before: 'Nemůžu žít bez' })).toEqual({
      kind: 'correct',
      variantIndex: 0,
    });
    expect(checkForm('s kávy', kava.forms.sg[1], { paradigm: kava, case: 2, number: 'sg', before: 'Nemůžu žít bez' }).kind).toBe('wrong');
  });
  it('dictionary noun with diacritics error in stem', () => {
    const d = noun('dům');
    expect(checkForm('dum', d.forms.sg[0], { paradigm: d, case: 1, number: 'sg' })).toEqual({ kind: 'diacritics', expected: 'dům' });
  });
  it('works without a paradigm', () => {
    expect(checkForm('pánovi', ['pánovi'], { paradigm: null, case: 3, number: 'sg' }).kind).toBe('correct');
    expect(checkForm('panovi', ['pánovi'], { paradigm: null, case: 3, number: 'sg' }).kind).toBe('diacritics');
  });
});
