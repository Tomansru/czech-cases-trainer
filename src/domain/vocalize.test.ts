import { describe, expect, it } from 'vitest';
import { vocalize, type VocPrep } from './vocalize';

const pairs: [VocPrep, string, string][] = [
  ['v', 'škole', 've'], ['v', 'Praze', 'v'], ['v', 'městě', 've'], ['v', 'hlavě', 'v'], ['v', 'vodě', 've'],
  ['v', 'Francii', 've'], ['v', 'skříni', 've'], ['v', 'sklepě', 've'], ['v', 'středu', 've'], ['v', 'třídě', 've'],
  ['v', 'čtvrtek', 've'], ['v', 'dveřích', 've'], ['v', 'tmě', 've'], ['v', 'hře', 've'], ['v', 'obchodě', 'v'],
  ['v', 'autě', 'v'], ['v', 'lese', 'v'], ['v', 'parku', 'v'], ['v', 'restauraci', 'v'], ['v', 'Brně', 'v'],
  ['k', 'stolu', 'ke'], ['k', 'babičce', 'k'], ['k', 'škole', 'ke'], ['k', 'kamarádovi', 'ke'], ['k', 'mně', 'ke'],
  ['k', 'psovi', 'ke'], ['k', 'dveřím', 'ke'], ['k', 'lékaři', 'k'], ['k', 'zdi', 'ke'], ['k', 'Gustavovi', 'ke'],
  ['k', 'sestře', 'k'], ['k', 'otci', 'k'],
  ['s', 'sestrou', 'se'], ['s', 'bratrem', 's'], ['s', 'psem', 'se'], ['s', 'ženou', 'se'], ['s', 'školou', 'se'],
  ['s', 'zeleninou', 'se'], ['s', 'mnou', 'se'], ['s', 'lvem', 'se'], ['s', 'kamarádem', 's'], ['s', 'mámou', 's'],
  ['z', 'školy', 'ze'], ['z', 'Prahy', 'z'], ['z', 'dveří', 'ze'], ['z', 'země', 'ze'], ['z', 'skříně', 'ze'],
  ['z', 'Slovenska', 'ze'], ['z', 'psa', 'ze'], ['z', 'dřeva', 'ze'], ['z', 'dne', 'ze'], ['z', 'Brna', 'z'],
  ['z', 'obchodu', 'z'], ['z', 'hotelu', 'z'],
];

describe('vocalize (SPEC §4.8)', () => {
  it.each(pairs)('%s + %s → %s', (p, w, exp) => {
    expect(vocalize(p, w)).toBe(exp);
  });
  it('has 40+ cases', () => expect(pairs.length).toBeGreaterThanOrEqual(40));
  it('ch counts as one letter (v chodbě, k chlapci)', () => {
    expect(vocalize('v', 'chodbě')).toBe('v');
    expect(vocalize('k', 'chlapci')).toBe('k');
  });
  it('prepOverrides win', () => {
    expect(vocalize('v', 'měsíci')).toBe('ve');
    expect(vocalize('v', 'měsíci', { 'v|měsíci': 'v' })).toBe('v');
    expect(vocalize('z', 'Hradu', { 'z|hradu': 'z' })).toBe('z');
  });
  it('empty word → bare preposition', () => expect(vocalize('k', '')).toBe('k'));
});
