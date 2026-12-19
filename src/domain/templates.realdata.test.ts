/**
 * Content checks of public/data/templates.json against the engine (SPEC §5.3): schema details the engine does not
 * enforce, contrast pairs, case quotas, required triggers, and that every slot has words in the real dictionary.
 * Manual proof-reading of substitutions: `npm run templates:sample`.
 */
import { describe, expect, it } from 'vitest';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildDictionary } from './dictionary';
import { buildTemplateSet, slotCandidates } from './templates';
import { GENDERS } from './cases';
import type { CaseNo, Template, TemplatesFile } from './types';

const root = resolve(import.meta.dirname, '../..');
const file = JSON.parse(readFileSync(resolve(root, 'public/data/templates.json'), 'utf8')) as TemplatesFile;
const dict = buildDictionary(JSON.parse(readFileSync(resolve(root, 'public/data/nouns.json'), 'utf8')));
const set = buildTemplateSet(file);
const templates = set.templates;
/** semantic classes defined by the data pipeline */
const SETS = new Set(Object.keys((JSON.parse(readFileSync(resolve(root, 'scripts/data/sets.json'), 'utf8')) as { sets: object }).sets));

const MIN_TOTAL = 320;
/** per case: target share of all templates in % (±3) and minimum number of plural templates */
const QUOTA: Record<CaseNo, [number, number]> = { 1: [8, 12], 2: [20, 24], 3: [13, 14], 4: [20, 22], 5: [7, 6], 6: [16, 16], 7: [16, 18] };
const TRIGGER_KINDS = ['prep', 'verb', 'numeral', 'quantity', 'function', 'address'];
/** prepositions with a «where to / where» contrast: at least two 4.+6./7. pád pairs each */
const DIR_PREPS = ['na', 'za', 'před', 'nad', 'pod', 'mezi'];
const REQUIRED_TRIGGERS: Partial<Record<CaseNo, string[]>> = {
  2: ['bez', 'do', 'od', 'z', 'u', 'vedle', 'kolem', 'blízko', 'místo', 'během', 'podle', 'kromě', 'uprostřed', 'bát se', 'zeptat se', 'všimnout si', 'účastnit se', 'kolik', 'mnoho', 'málo', 'několik', '5+', 'kilo', 'litr', 'kousek', 'trochu', 'sklenice', 'possession'],
  3: ['k', 'kvůli', 'díky', 'proti', 'naproti', 'pomáhat', 'rozumět', 'věřit', 'děkovat', 'telefonovat', 'volat', 'dát', 'říct', 'psát', 'líbit se', 'chutnat', 'patřit', 'vadit', 'gratulovat', 'věk'],
  4: ['vidět', 'znát', 'mít', 'hledat', 'kupovat', 'číst', 'jíst', 'pít', 'potřebovat', 'chtít', 'mít rád', 'pro', 'přes', 'čekat na', 'dívat se na', 'myslet na', 'těšit se na', 'zajímat se o', 'starat se o', 'prosit o', 'na', 'za', 'před', 'nad', 'pod', 'mezi', 'v den', 'za čas'],
  5: ['pane', 'paní', 'family', 'animal', 'vážení'],
  6: ['v', 'na', 'o', 'po', 'při'],
  7: ['s', 'před', 'za', 'nad', 'pod', 'mezi', 'doprava', 'nástroj', 'být', 'stát se', 'zabývat se', 'chlubit se', 'cesta'],
};

/** Problems of one template beyond what buildTemplateSet rejects. */
function schemaProblems(t: Template): string[] {
  const p: string[] = [];
  const count = (s: string, re: RegExp) => (s.match(re) ?? []).length;
  if (count(t.ru, /\{ru\}/g) !== 1) p.push('ru must contain exactly one {ru}');
  if (t.ru.includes('[{ru}]')) p.push('ru: the engine adds the brackets around {ru}');
  if (/[{}]/.test(t.cs.replace(/\{slot\}|\{agr:[^}]+\}|\{prep:[^}]+\}/g, ''))) p.push('stray braces in cs');
  const opens = count(t.cs, /\[\[/g);
  if (opens !== count(t.cs, /\]\]/g) || opens > 1) p.push('at most one [[trigger]] pair');
  if (!TRIGGER_KINDS.includes(t.trigger.kind)) p.push(`trigger.kind ${t.trigger.kind}`);
  if (!t.why || t.why.length < 10) p.push('empty why');
  if (![1, 2, 3].includes(t.level)) p.push('level 1..3');
  if (t.case === 5 && t.number === 'pl' && t.ruTrap) p.push('no vocative ruTrap in plural (Voc = Nom)');
  const s = t.slot;
  if (s.gender && !s.gender.every((g) => GENDERS.includes(g))) p.push('slot.gender');
  if (s.sets && (!s.sets.length || !s.sets.every((x) => SETS.has(x)))) p.push(`slot.sets: unknown class in ${s.sets.join(',')}`);
  if (s.maxTier !== undefined && ![1, 2, 3].includes(s.maxTier)) p.push('slot.maxTier 1..3');
  if (!s.include && !s.gender && !s.sets) p.push('unconstrained slot');
  return p.map((x) => `${t.id}: ${x}`);
}

describe('templates.json content', () => {
  it('passes the engine validation and the schema details', () => {
    expect(file.version).toBe(1);
    expect(set.warnings).toEqual([]);
    expect(templates.flatMap(schemaProblems)).toEqual([]);
  });

  it('contrast groups are 4.+6./7. pád pairs with one preposition; ≥ 2 pairs per direction preposition', () => {
    const bad: string[] = [];
    const perPrep: Record<string, number> = {};
    for (const [id, list] of set.byContrast) {
      const cases = list.map((t) => t.case).sort().join(',');
      const ok = list.length === 2 && new Set(list.map((t) => t.trigger.key)).size === 1 && (cases === '4,6' || cases === '4,7') && list[0].number === list[1].number;
      if (!ok) bad.push(`${id}: ${list.map((t) => `${t.id}/${t.case}${t.number}`).join(' ')}`);
      else perPrep[list[0].trigger.key] = (perPrep[list[0].trigger.key] ?? 0) + 1;
    }
    expect(bad).toEqual([]);
    for (const p of DIR_PREPS) expect(perPrep[p] ?? 0, `pairs for «${p}»`).toBeGreaterThanOrEqual(2);
  });

  it('case quotas', () => {
    expect(templates.length).toBeGreaterThanOrEqual(MIN_TOTAL);
    for (const [c, [target, minPl]] of Object.entries(QUOTA)) {
      const of = templates.filter((t) => t.case === Number(c));
      const pct = (of.length / templates.length) * 100;
      expect(Math.abs(pct - target), `${c}. pád: ${pct.toFixed(1)} % (target ${target} ± 3)`).toBeLessThanOrEqual(3);
      expect(of.filter((t) => t.number === 'pl').length, `${c}. pád plural`).toBeGreaterThanOrEqual(minPl);
    }
  });

  it('every required trigger has a template', () => {
    const have = new Set(templates.map((t) => `${t.case}|${t.trigger.key}`));
    const missing = Object.entries(REQUIRED_TRIGGERS).flatMap(([c, keys]) => keys!.filter((k) => !have.has(`${c}|${k}`)).map((k) => `${c}:${k}`));
    expect(missing).toEqual([]);
  });

  it('every slot has words in the dictionary', () => {
    expect(templates.filter((t) => slotCandidates(t, dict).length === 0).map((t) => t.id)).toEqual([]);
  });
});
