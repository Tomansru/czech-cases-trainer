import { describe, expect, it } from 'vitest';
import { PATTERNS } from './vzory';
import { VZORY } from './cases';
import type { NumberKey } from './types';

const rows = (v: keyof typeof PATTERNS, n: NumberKey) => PATTERNS[v].forms[n].map((c) => c.join('/')).join(' ');

describe('vzory (SPEC §4 reference tables)', () => {
  it('has 14 patterns with 7+7 non-empty cells', () => {
    expect(Object.keys(PATTERNS)).toHaveLength(14);
    for (const v of VZORY) {
      for (const n of ['sg', 'pl'] as const) {
        expect(PATTERNS[v].forms[n]).toHaveLength(7);
        expect(PATTERNS[v].endings[n]).toHaveLength(7);
        for (let i = 0; i < 7; i++) {
          expect(PATTERNS[v].forms[n][i].length).toBeGreaterThan(0);
          expect(PATTERNS[v].endings[n][i].length).toBe(PATTERNS[v].forms[n][i].length);
        }
      }
    }
  });

  it('every form = stem + ending (except known stem changes: pane, píseň)', () => {
    const exceptions = new Set(['pán|sg|5|0', 'píseň|sg|1|0', 'píseň|sg|4|0']);
    for (const v of VZORY) {
      const p = PATTERNS[v];
      for (const n of ['sg', 'pl'] as const)
        p.forms[n].forEach((cell, i) =>
          cell.forEach((f, j) => {
            if (exceptions.has(`${v}|${n}|${i + 1}|${j}`)) return;
            expect(f, `${v} ${n} ${i + 1}`).toBe(p.stem + p.endings[n][i][j]);
          }),
        );
    }
  });

  it('matches the tables of SPEC §4 (snapshot of key rows)', () => {
    expect(rows('pán', 'sg')).toBe('pán pána pánovi/pánu pána pane pánovi/pánu pánem');
    expect(rows('pán', 'pl')).toBe('páni/pánové pánů pánům pány páni/pánové pánech pány');
    expect(rows('muž', 'pl')).toBe('muži/mužové mužů mužům muže muži/mužové mužích muži');
    expect(rows('předseda', 'sg')).toBe('předseda předsedy předsedovi předsedu předsedo předsedovi předsedou');
    expect(rows('soudce', 'sg')).toBe('soudce soudce soudci/soudcovi soudce soudce soudci/soudcovi soudcem');
    expect(rows('hrad', 'sg')).toBe('hrad hradu hradu hrad hrade hradu/hradě hradem');
    expect(rows('stroj', 'pl')).toBe('stroje strojů strojům stroje stroje strojích stroji');
    expect(rows('žena', 'pl')).toBe('ženy žen ženám ženy ženy ženách ženami');
    expect(rows('růže', 'sg')).toBe('růže růže růži růži růže růži růží');
    expect(rows('píseň', 'pl')).toBe('písně písní písním písně písně písních písněmi');
    expect(rows('kost', 'pl')).toBe('kosti kostí kostem kosti kosti kostech kostmi');
    expect(rows('město', 'sg')).toBe('město města městu město město městě/městu městem');
    expect(rows('moře', 'pl')).toBe('moře moří mořím moře moře mořích moři');
    expect(rows('kuře', 'sg')).toBe('kuře kuřete kuřeti kuře kuře kuřeti kuřetem');
    expect(rows('kuře', 'pl')).toBe('kuřata kuřat kuřatům kuřata kuřata kuřatech kuřaty');
    expect(rows('stavení', 'pl')).toBe('stavení stavení stavením stavení stavení staveních staveními');
  });

  it('cross-pattern regularities hold (SPEC §4.5)', () => {
    for (const v of VZORY) {
      const p = PATTERNS[v];
      expect(p.forms.pl[4], `${v}: 5 pl = 1 pl`).toEqual(p.forms.pl[0]);
      if (p.gender === 'n') for (const n of ['sg', 'pl'] as const) {
        expect(p.forms[n][3]).toEqual(p.forms[n][0]);
        expect(p.forms[n][4]).toEqual(p.forms[n][0]);
      }
      if (p.gender === 'mi') for (const n of ['sg', 'pl'] as const) expect(p.forms[n][3]).toEqual(p.forms[n][0]);
      if (p.gender === 'ma' && v !== 'předseda') expect(p.forms.sg[3]).toEqual(p.forms.sg[1]);
      if (p.gender === 'ma') expect(p.forms.pl[3]).not.toEqual(p.forms.pl[1]);
      if (p.gender === 'f' || p.gender === 'ma') expect(new Set(p.forms.sg[5])).toEqual(new Set(p.forms.sg[2]));
    }
  });

  it('neighbours are valid and not self', () => {
    for (const v of VZORY) for (const nb of PATTERNS[v].neighbours) {
      expect(VZORY).toContain(nb);
      expect(nb).not.toBe(v);
    }
  });
});
