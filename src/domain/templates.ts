/** Sentence templates: parsing, validation, slot filtering, rendering (SPEC §5.3). */
import type { AgrEntry, CaseNo, Gender, Noun, NumberKey, SentencePart, Template, TemplatesFile } from './types';
import { isVocPrep, vocalize, type VocPrep } from './vocalize';
import { capitalize } from './normalize';
import { CASES, GENDERS, cellKey, isGender, isVzor } from './cases';
import type { Dictionary } from './dictionary';
import { fitsTier, nounTier } from './vocab';

// ---------------------------------------------------------------- tokens

export type Token =
  | { kind: 'text'; text: string; trigger: boolean }
  | { kind: 'slot'; trigger: boolean }
  | { kind: 'prep'; prep: VocPrep; trigger: boolean }
  | { kind: 'agr'; key: string; trigger: boolean };

const TOKEN_RE = /\{slot\}|\{prep:([a-z])\}|\{agr:([^}]+)\}|\[\[|\]\]/g;

export function parseTemplate(cs: string): Token[] {
  const out: Token[] = [];
  let trigger = false;
  let last = 0;
  const pushText = (t: string) => {
    if (t) out.push({ kind: 'text', text: t, trigger });
  };
  for (const m of cs.matchAll(TOKEN_RE)) {
    pushText(cs.slice(last, m.index));
    last = m.index! + m[0].length;
    if (m[0] === '[[') trigger = true;
    else if (m[0] === ']]') trigger = false;
    else if (m[0] === '{slot}') out.push({ kind: 'slot', trigger });
    else if (m[1] !== undefined) {
      if (!isVocPrep(m[1])) throw new Error(`unknown preposition {prep:${m[1]}}`);
      out.push({ kind: 'prep', prep: m[1], trigger });
    } else if (m[2] !== undefined) out.push({ kind: 'agr', key: m[2], trigger });
  }
  pushText(cs.slice(last));
  return out;
}

// ---------------------------------------------------------------- validation & index

export interface TemplateSet {
  version: number;
  templates: Template[];
  agr: Record<string, AgrEntry>;
  prepOverrides: Record<string, string>;
  byId: Map<string, Template>;
  /** key "case|number" */
  byCaseNumber: Map<string, Template[]>;
  byContrast: Map<string, Template[]>;
  warnings: string[];
}

export function validateTemplate(t: Template, agr: Record<string, AgrEntry>): string[] {
  const errs: string[] = [];
  if (!t || typeof t !== 'object') return ['not an object'];
  if (!t.id) errs.push('missing id');
  if (typeof t.cs !== 'string') return [...errs, 'missing cs'];
  if (!CASES.includes(t.case)) errs.push(`bad case ${t.case}`);
  if (t.number !== 'sg' && t.number !== 'pl') errs.push(`bad number ${t.number}`);
  let tokens: Token[] = [];
  try {
    tokens = parseTemplate(t.cs);
  } catch (e) {
    errs.push(String(e));
  }
  const slots = tokens.filter((x) => x.kind === 'slot').length;
  if (slots !== 1) errs.push(`expected exactly one {slot}, got ${slots}`);
  for (const tok of tokens) {
    if (tok.kind === 'agr') {
      const e = agr[tok.key];
      if (!e) errs.push(`unknown agr key ${tok.key}`);
      else if (!GENDERS.every((g) => typeof e[g] === 'string')) errs.push(`agr ${tok.key} lacks a gender`);
    }
  }
  if (!t.trigger || !t.trigger.kind || !t.trigger.key) errs.push('missing trigger');
  if (!t.slot || typeof t.slot !== 'object') errs.push('missing slot');
  else {
    if (t.slot.gender && !t.slot.gender.every(isGender)) errs.push('bad slot.gender');
    if (t.slot.vzor && !t.slot.vzor.every(isVzor)) errs.push('bad slot.vzor');
  }
  if (typeof t.ru !== 'string') errs.push('missing ru');
  return errs;
}

export function buildTemplateSet(file: TemplatesFile): TemplateSet {
  const warnings: string[] = [];
  const agr = file.agr ?? {};
  const templates: Template[] = [];
  const seen = new Set<string>();
  for (const t of file.templates ?? []) {
    const errs = validateTemplate(t, agr);
    if (t?.id && seen.has(t.id)) errs.push('duplicate id');
    if (errs.length) {
      warnings.push(`template ${t?.id ?? '?'}: ${errs.join('; ')}`);
      continue;
    }
    seen.add(t.id);
    templates.push({ ...t, level: t.level ?? 1 });
  }
  const byCaseNumber = new Map<string, Template[]>();
  const byContrast = new Map<string, Template[]>();
  const byId = new Map<string, Template>();
  for (const t of templates) {
    byId.set(t.id, t);
    const k = cellKey(t.case, t.number);
    byCaseNumber.set(k, [...(byCaseNumber.get(k) ?? []), t]);
    if (t.contrast) byContrast.set(t.contrast, [...(byContrast.get(t.contrast) ?? []), t]);
  }
  return {
    version: file.version ?? 1,
    templates,
    agr,
    prepOverrides: file.prepOverrides ?? {},
    byId,
    byCaseNumber,
    byContrast,
    warnings,
  };
}

// ---------------------------------------------------------------- slot filtering

export interface SlotFilterOptions {
  /** 0 / undefined = no limit */
  maxRank?: number;
  /** highest vocabulary tier (vocab.ts); 0 / undefined = no limit. Like maxRank, not applied to `include` */
  maxTier?: number;
  includeIrregular?: boolean;
}

/** maxTier applied to words that came through `slot.sets` when the slot does not set its own. */
export const DEFAULT_SET_MAX_TIER = 2;

/**
 * Slot filter (SPEC §5.3.4; reference implementation: scripts/validate-templates.mjs `candidates`):
 *  - a word listed in `include` fits regardless of gender / tags / vzor / locPrep;
 *  - else, if `sets` is given: the word must share a class with the slot, have tier ≤ `maxTier`
 *    (default DEFAULT_SET_MAX_TIER) and pass gender / vzor / locPrep / tagsAny;
 *  - else, if only `include` is given: nothing else fits;
 *  - else: gender / tagsAny / vzor / locPrep.
 * Then for every word: tagsNone, exclude, slot.maxRank, non-empty cell (and `only`).
 * Session options (global rank / tier limits, irregular) apply to words not explicitly included
 * (docs/DECISIONS.md §7–8).
 */
export function nounFitsSlot(t: Template, noun: Noun, opts: SlotFilterOptions = {}): boolean {
  const s = t.slot ?? {};
  const cell = noun.forms[t.number]?.[t.case - 1];
  if (!cell || cell.length === 0 || !cell[0]) return false;
  if (noun.only && noun.only !== t.number) return false;
  const included = !!s.include && s.include.includes(noun.lemma);
  const basic = () =>
    (!s.gender || s.gender.includes(noun.gender)) &&
    (!s.tagsAny || s.tagsAny.some((x) => noun.tags.includes(x))) &&
    (!s.vzor || s.vzor.includes(noun.vzor)) &&
    (!s.locPrep || (noun.locPrep ?? 'v') === s.locPrep);
  if (!included) {
    if (s.sets && s.sets.length) {
      if (!noun.sets || !s.sets.some((x) => noun.sets!.includes(x))) return false;
      if (nounTier(noun) > (s.maxTier ?? DEFAULT_SET_MAX_TIER)) return false;
      if (!basic()) return false;
    } else if (s.include && s.include.length) return false;
    else if (!basic()) return false;
    if (opts.includeIrregular === false && noun.irregular) return false;
    if (opts.maxRank && noun.rank > opts.maxRank) return false;
    if (!fitsTier(noun, opts.maxTier)) return false;
  }
  if (s.tagsNone && s.tagsNone.some((x) => noun.tags.includes(x))) return false;
  if (s.exclude && s.exclude.includes(noun.lemma)) return false;
  if (s.maxRank && noun.rank > s.maxRank) return false;
  return true;
}

const candCache = new WeakMap<Dictionary, WeakMap<Template, Map<string, Noun[]>>>();

/** Words fitting a slot; cached per (dictionary, template, options) — sets-slots scan the whole dictionary. */
export function slotCandidates(t: Template, dict: Dictionary, opts: SlotFilterOptions = {}): Noun[] {
  let byT = candCache.get(dict);
  if (!byT) candCache.set(dict, (byT = new WeakMap()));
  let byOpts = byT.get(t);
  if (!byOpts) byT.set(t, (byOpts = new Map()));
  const key = `${opts.maxRank ?? 0}|${opts.maxTier ?? 0}|${opts.includeIrregular ?? ''}`;
  let r = byOpts.get(key);
  if (!r) byOpts.set(key, (r = computeSlotCandidates(t, dict, opts)));
  return r;
}

function computeSlotCandidates(t: Template, dict: Dictionary, opts: SlotFilterOptions): Noun[] {
  const s = t.slot ?? {};
  const hasSel = (s.include?.length ?? 0) + (s.tagsAny?.length ?? 0) + (s.sets?.length ?? 0) > 0;
  let pool: Iterable<Noun> = dict.nouns;
  if (hasSel && !(s.sets && s.sets.length)) {
    // fast path through the indices (sets have no index: scan everything)
    const set = new Set<Noun>();
    for (const l of s.include ?? []) for (const n of dict.byLemma.get(l) ?? []) set.add(n);
    for (const tag of s.tagsAny ?? []) for (const n of dict.byTag.get(tag) ?? []) set.add(n);
    pool = set;
  }
  const out: Noun[] = [];
  for (const n of pool) if (nounFitsSlot(t, n, opts)) out.push(n);
  return out;
}

// ---------------------------------------------------------------- rendering

export interface RenderedSentence {
  parts: SentencePart[];
  /** full sentence with the answer filled in */
  full: string;
  /** text before the slot (trimmed) */
  before: string;
  ru: string;
  answers: string[];
}

function firstWord(s: string): string {
  const m = /\p{L}[\p{L}-]*/u.exec(s);
  return m ? m[0] : '';
}

export function renderTemplate(
  t: Template,
  noun: Noun,
  set: Pick<TemplateSet, 'agr' | 'prepOverrides'>,
): RenderedSentence {
  const tokens = parseTemplate(t.cs);
  const answers = noun.forms[t.number][t.case - 1];
  const g: Gender = noun.gender;
  const resolved: SentencePart[] = tokens.map((tok): SentencePart => {
    switch (tok.kind) {
      case 'text':
        return { kind: 'text', text: tok.text, trigger: tok.trigger };
      case 'slot':
        return { kind: 'slot', text: answers[0] ?? '', trigger: tok.trigger };
      case 'agr':
        return { kind: 'agr', text: set.agr[tok.key]?.[g] ?? '', trigger: tok.trigger };
      case 'prep':
        return { kind: 'prep', text: tok.prep, trigger: tok.trigger };
    }
  });
  // vocalize prepositions by the next word
  for (let i = 0; i < resolved.length; i++) {
    const tok = tokens[i];
    if (tok.kind !== 'prep') continue;
    let next = '';
    for (let j = i + 1; j < resolved.length && !next; j++) {
      next = resolved[j].kind === 'text' ? firstWord(resolved[j].text) : resolved[j].text;
    }
    resolved[i] = { ...resolved[i], text: vocalize(tok.prep, next, set.prepOverrides) };
  }
  // capitalization: slot / agr / prep at the start of the sentence (display only)
  const firstIdx = resolved.findIndex((p) => p.kind !== 'text' || p.text.trim() !== '');
  if (firstIdx >= 0 && resolved[firstIdx].kind !== 'text') {
    resolved[firstIdx] = { ...resolved[firstIdx], text: capitalize(resolved[firstIdx].text) };
  }
  const full = resolved.map((p) => p.text).join('');
  const slotIdx = resolved.findIndex((p) => p.kind === 'slot');
  const before = resolved
    .slice(0, slotIdx)
    .map((p) => p.text)
    .join('')
    .trim();
  const ru = renderRu(t.ru, t.number === 'pl' ? `${noun.ru}, мн.` : noun.ru);
  return { parts: resolved, full, before, ru, answers };
}

/** Russian frame: {ru} → [lemma translation]; brackets are added by the engine (also accepts legacy "[{ru}]"). */
export function renderRu(frame: string, ru: string): string {
  return frame.includes('[{ru}]') ? frame.replace('[{ru}]', `[${ru}]`) : frame.replace('{ru}', `[${ru}]`);
}

/** A paired example from the same contrast group (other case), rendered with the same noun if it fits. */
export function contrastExample(t: Template, noun: Noun, set: TemplateSet): { template: Template; text: string } | null {
  if (!t.contrast) return null;
  const group = (set.byContrast.get(t.contrast) ?? []).filter((x) => x.id !== t.id && x.case !== t.case);
  for (const other of group) {
    if (nounFitsSlot(other, noun, {})) return { template: other, text: renderTemplate(other, noun, set).full };
  }
  return null;
}

export function templatesFor(set: TemplateSet, c: CaseNo, n: NumberKey): Template[] {
  return set.byCaseNumber.get(cellKey(c, n)) ?? [];
}

const TRIGGER_LABELS: Record<string, string> = {
  'function:subject': 'подлежащее',
  'function:possession': 'принадлежность («чей?»)',
  'function:věk': 'возраст',
  'function:zima': 'состояние («zima»)',
  'function:doprava': 'транспорт («чем?»)',
  'function:nástroj': 'инструмент («чем?»)',
  'function:cesta': 'путь («по чему?»)',
  'address:name': 'обращение по имени',
  'address:friend': 'обращение к другу',
  'address:family': 'обращение к родным',
  'address:animal': 'обращение к животному',
  'address:pane': 'обращение «pane»',
  'address:paní': 'обращение «paní»',
  'address:pl': 'обращение во мн. числе',
  'address:vážení': 'обращение «vážení»',
  'address:milí': 'обращение «milí»',
  'numeral:3': 'числительное 3–4',
  'numeral:dva': 'числительное 2',
  'numeral:5+': 'числительное 5 и больше',
};

/** Russian label of a trigger stat key («kind:key»); prepositions, verbs and quantity words stay Czech. */
export function triggerLabel(triggerKey: string): string {
  const i = triggerKey.indexOf(':');
  const key = i >= 0 ? triggerKey.slice(i + 1) : triggerKey;
  return TRIGGER_LABELS[triggerKey] ?? key;
}
