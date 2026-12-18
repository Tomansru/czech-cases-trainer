import { describe, expect, it } from 'vitest';
import { ALL_CONSONANTS, consonantType, expectedVzor, explainVzorChoice, finalConsonant } from './consonants';
import type { Gender, Vzor } from './types';

describe('consonants', () => {
  it('classifies all letters', () => {
    expect(ALL_CONSONANTS).toHaveLength(25);
    for (const l of ['h', 'ch', 'k', 'r', 'd', 't', 'n', 'g']) expect(consonantType(l)).toBe('hard');
    for (const l of ['ž', 'š', 'č', 'ř', 'c', 'j', 'ď', 'ť', 'ň']) expect(consonantType(l)).toBe('soft');
    for (const l of ['b', 'f', 'l', 'm', 'p', 's', 'v', 'z']) expect(consonantType(l)).toBe('ambiguous');
    expect(consonantType('a')).toBeNull();
  });

  it('finalConsonant treats ch as one letter', () => {
    expect(finalConsonant('hoch')).toBe('ch');
    expect(finalConsonant('Čech')).toBe('ch');
    expect(finalConsonant('stůl')).toBe('l');
    expect(finalConsonant('žena')).toBeNull();
    expect(finalConsonant('kůň')).toBe('ň');
  });

  const cases: [Gender, string, Vzor][] = [
    ['ma', 'student', 'pán'], ['ma', 'doktor', 'pán'], ['ma', 'pes', 'pán'], ['ma', 'kluk', 'pán'], ['ma', 'bratr', 'pán'],
    ['ma', 'lékař', 'muž'], ['ma', 'otec', 'muž'], ['ma', 'muž', 'muž'], ['ma', 'kolega', 'předseda'], ['ma', 'turista', 'předseda'],
    ['ma', 'průvodce', 'soudce'], ['mi', 'obchod', 'hrad'], ['mi', 'stůl', 'hrad'], ['mi', 'dům', 'hrad'], ['mi', 'les', 'hrad'],
    ['mi', 'vlak', 'hrad'], ['mi', 'pokoj', 'stroj'], ['mi', 'čaj', 'stroj'], ['mi', 'klíč', 'stroj'], ['mi', 'měsíc', 'stroj'],
    ['f', 'škola', 'žena'], ['f', 'ulice', 'růže'], ['f', 'kuchyně', 'růže'], ['f', 'radost', 'kost'], ['f', 'skříň', 'píseň'],
    ['n', 'auto', 'město'], ['n', 'moře', 'moře'], ['n', 'nádraží', 'stavení'], ['n', 'muzeum', 'město'], ['n', 'okno', 'město'],
  ];
  it.each(cases)('expectedVzor(%s, %s) = %s', (g, w, v) => {
    expect(expectedVzor(g, w)).toBe(v);
  });

  it('naive rule fails on traps', () => {
    expect(expectedVzor('ma', 'učitel')).toBe('pán'); // real: muž
    expect(expectedVzor('mi', 'cíl')).toBe('hrad'); // real: stroj
    expect(expectedVzor('f', 'věc')).toBe('píseň'); // real: kost
    expect(expectedVzor('n', 'kuře')).toBe('moře'); // real: kuře
  });

  it('explains the choice', () => {
    expect(explainVzorChoice('stůl', 'mi', 'hrad', 'stůl → stolu')).toMatch(/двойственную l → hrad/);
    expect(explainVzorChoice('cíl', 'mi', 'stroj')).toMatch(/исключение/);
    expect(explainVzorChoice('věc', 'f', 'kost')).toMatch(/2\. pádu/);
  });
});
