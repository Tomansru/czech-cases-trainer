import { describe, expect, it } from 'vitest';
import { buildTemplateSet, contrastExample, nounFitsSlot, parseTemplate, renderRu, renderTemplate, slotCandidates } from './templates';
import { fixtureDict, fixtureTemplates, noun } from './__fixtures__';
import type { Template, TemplatesFile } from './types';

const T = (over: Partial<Template>): Template => ({
  id: 't', cs: 'Vidím {slot}.', ru: 'Я вижу {ru}.', case: 4, number: 'sg', slot: {},
  trigger: { kind: 'verb', key: 'vidět' }, why: '', level: 1, ...over,
});

describe('templates (SPEC §5.3)', () => {
  it('parses tokens and trigger markup', () => {
    expect(parseTemplate('Ne[[rozumím]] {slot}.')).toEqual([
      { kind: 'text', text: 'Ne', trigger: false },
      { kind: 'text', text: 'rozumím', trigger: true },
      { kind: 'text', text: ' ', trigger: false },
      { kind: 'slot', trigger: false },
      { kind: 'text', text: '.', trigger: false },
    ]);
    const t = parseTemplate('Jsem [[{prep:z}]] {slot}. {agr:dva}');
    expect(t.map((x) => x.kind)).toEqual(['text', 'prep', 'text', 'slot', 'text', 'agr']);
    expect(t[1]).toEqual({ kind: 'prep', prep: 'z', trigger: true });
  });

  it('validates: exactly one slot, known agr keys', () => {
    const set = buildTemplateSet({
      version: 1,
      agr: { dva: { ma: 'dva', mi: 'dva', f: 'dvě', n: 'dvě' } },
      templates: [T({ id: 'ok' }), T({ id: 'two', cs: '{slot} {slot}' }), T({ id: 'agr', cs: '{agr:nope} {slot}' }), T({ id: 'ok' })],
    } as TemplatesFile);
    expect(set.templates.map((t) => t.id)).toEqual(['ok']);
    expect(set.warnings).toHaveLength(3);
  });

  it('fixture templates are valid', () => {
    expect(fixtureTemplates().warnings).toEqual([]);
  });

  it('filters the slot by every constraint', () => {
    const k = noun('kluk');
    expect(nounFitsSlot(T({ slot: { gender: ['ma'] } }), k)).toBe(true);
    expect(nounFitsSlot(T({ slot: { gender: ['f'] } }), k)).toBe(false);
    expect(nounFitsSlot(T({ slot: { tagsAny: ['person'] } }), k)).toBe(true);
    expect(nounFitsSlot(T({ slot: { tagsAny: ['food'] } }), k)).toBe(false);
    expect(nounFitsSlot(T({ slot: { tagsAny: ['person'], tagsNone: ['person'] } }), k)).toBe(false);
    expect(nounFitsSlot(T({ slot: { vzor: ['pán'] } }), k)).toBe(true);
    expect(nounFitsSlot(T({ slot: { vzor: ['muž'] } }), k)).toBe(false);
    expect(nounFitsSlot(T({ slot: { exclude: ['kluk'] } }), k)).toBe(false);
    expect(nounFitsSlot(T({ slot: { include: ['kluk'] } }), k)).toBe(true);
    expect(nounFitsSlot(T({ slot: { include: ['pes'] } }), k)).toBe(false);
    expect(nounFitsSlot(T({ slot: { include: ['kluk'], gender: ['f'] } }), k)).toBe(true); // include: gender/tags not checked (SPEC §5.3.4)
    expect(nounFitsSlot(T({ slot: { include: ['pes'], tagsAny: ['person'] } }), k)).toBe(false); // include without sets: only listed words
    expect(nounFitsSlot(T({ slot: { maxRank: 100 } }), k)).toBe(false);
    expect(nounFitsSlot(T({}), k, { maxRank: 300 })).toBe(false);
    expect(nounFitsSlot(T({ slot: { include: ['kluk'] } }), k, { maxRank: 300 })).toBe(true); // include ignores the global rank
    expect(nounFitsSlot(T({ slot: { locPrep: 'na' } }), noun('pošta'))).toBe(true);
    expect(nounFitsSlot(T({ slot: { locPrep: 'na' } }), noun('škola'))).toBe(false);
    expect(nounFitsSlot(T({ slot: { locPrep: 'v' } }), noun('škola'))).toBe(true);
    expect(nounFitsSlot(T({ number: 'pl' }), noun('Praha'))).toBe(false); // only sg
    expect(nounFitsSlot(T({ number: 'sg' }), noun('dveře'))).toBe(false); // only pl
    expect(nounFitsSlot(T({}), noun('člověk'), { includeIrregular: false })).toBe(false);
  });

  it('sets extension: include OR tags/sets', () => {
    const k = { ...noun('kluk'), sets: ['young'] };
    expect(nounFitsSlot(T({ slot: { sets: ['young'] } }), k)).toBe(true);
    expect(nounFitsSlot(T({ slot: { sets: ['dish'] } }), k)).toBe(false);
    expect(nounFitsSlot(T({ slot: { sets: ['dish'] } }), noun('kluk'))).toBe(false);
    expect(nounFitsSlot(T({ slot: { include: ['pes'], sets: ['young'] } }), k)).toBe(true);
    expect(nounFitsSlot(T({ slot: { include: ['pes'], sets: ['young'] } }), noun('pes'))).toBe(true);
    expect(nounFitsSlot(T({ slot: { include: ['pes'], sets: ['young'] } }), noun('student'))).toBe(false);
  });

  it('renders with agr by gender, vocalization and capitalization', () => {
    const set = fixtureTemplates();
    const r = renderTemplate(set.byId.get('n-num2-01')!, noun('skříň'), set);
    expect(r.full).toBe('V pokoji jsou dvě skříně.');
    expect(renderTemplate(set.byId.get('n-num2-01')!, noun('stůl'), set).full).toBe('V pokoji jsou dva stoly.');
    expect(renderTemplate(set.byId.get('g-z-01')!, noun('Praha'), set).full).toBe('Jsem z Prahy.');
    expect(renderTemplate(set.byId.get('i-s-01')!, noun('sestra'), set).full).toBe('Jdu tam se sestrou.');
    expect(renderTemplate(set.byId.get('d-k-01')!, noun('kolega'), set).full).toBe('Jdu ke kolegovi.');
    const pl = renderTemplate(set.byId.get('l-v-pl-01')!, noun('restaurace'), set);
    expect(pl.full).toBe('V restauracích je draho.');
    expect(pl.parts[0]).toEqual({ kind: 'prep', text: 'V', trigger: true });
    const voc = renderTemplate(set.byId.get('v-family-01')!, noun('sestra'), set);
    expect(voc.full).toBe('Sestro, pojď sem!');
    expect(voc.answers).toEqual(['sestro']);
    expect(renderTemplate(set.byId.get('v-vazeni-01')!, noun('učitel'), set).full).toBe('Vážení učitelé, vítejte!');
    expect(r.ru).toBe('В комнате два/две [шкаф, мн.].');
    expect(renderTemplate(set.byId.get('g-bez-01')!, noun('káva'), set).before).toBe('Nemůžu žít bez');
  });

  it('adds brackets around the Russian word (also legacy "[{ru}]")', () => {
    expect(renderRu('Это {ru}.', 'стол')).toBe('Это [стол].');
    expect(renderRu('Это [{ru}].', 'стол')).toBe('Это [стол].');
  });

  it('empty pool → no candidates', () => {
    expect(slotCandidates(T({ slot: { include: ['neexistuje'] } }), fixtureDict())).toEqual([]);
  });

  it('contrast example uses the same noun', () => {
    const set = fixtureTemplates();
    const ex = contrastExample(set.byId.get('a-na-dir-01')!, noun('stůl'), set);
    expect(ex?.text).toBe('Kniha je na stole.');
  });
});
