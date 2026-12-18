/**
 * Smoke test on the real data files (public/data/nouns.json, templates.json).
 * Skipped when the files are absent.
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildDictionary } from './dictionary';
import { buildTemplateSet, renderTemplate, slotCandidates } from './templates';
import { createRng } from './rng';
import type { ExerciseId, Noun, Task, Template, TemplatesFile } from './types';
import { nounTier } from './vocab';
import { generateTask, type GenContext, type SessionConfig } from './generators';
import { defaultSettings, emptyProgress } from './progress';
import { createSession, answer, next } from './session';

const NOUNS = resolve(import.meta.dirname, '../../public/data/nouns.json');
const TPL = resolve(import.meta.dirname, '../../public/data/templates.json');
const hasNouns = existsSync(NOUNS);
const hasTpl = existsSync(TPL);

const dict = hasNouns ? buildDictionary(JSON.parse(readFileSync(NOUNS, 'utf8'))) : null;
const templates = hasTpl ? buildTemplateSet(JSON.parse(readFileSync(TPL, 'utf8')) as TemplatesFile) : null;
const TODAY = 20805;

function ctxFor(config: SessionConfig, seq: number): GenContext {
  return {
    config,
    progress: emptyProgress('2026-12-18T00:00:00Z'),
    settings: { ...defaultSettings(), maxRank: 0, includeIrregular: true },
    dict,
    templates,
    today: TODAY,
    history: [],
    seq,
    memo: {},
    newUsed: 0,
    newLimit: 6,
    origin: 'main',
  };
}

function assertTask(t: Task) {
  switch (t.kind) {
    case 'form':
    case 'sentence':
      expect(t.answers.length).toBeGreaterThan(0);
      expect(t.answers.every((a) => a.length > 0)).toBe(true);
      if (t.options) {
        expect(t.options).toHaveLength(4);
        expect(new Set(t.options).size).toBe(4);
        expect(t.options.filter((o) => t.answers.includes(o))).toHaveLength(1);
      }
      break;
    case 'table':
      expect(t.cells.length).toBeGreaterThan(0);
      for (const c of t.cells) expect(c.answers.length).toBeGreaterThan(0);
      break;
    case 'reverse':
      expect(t.correctCells.length).toBeGreaterThan(0);
      break;
    case 'classify':
      expect(t.options.length).toBeGreaterThan(1);
      expect(t.options.some((o) => t.correct.includes(o.id))).toBe(true);
  }
}

describe.skipIf(!hasNouns)('real nouns.json', () => {
  it('loads with few warnings', () => {
    expect(dict!.nouns.length).toBeGreaterThan(4000);
    const dropped = dict!.warnings.filter((w) => w.includes('skipped'));
    expect(dropped.length).toBeLessThan(20);
  });

  const cases: [SessionConfig['stage'], ExerciseId][] = [
    [1, 'E1.2'], [1, 'E1.3'], [1, 'E1.4'], [1, 'E1.5'],
    [3, 'E3.1'], [3, 'E3.2'], [3, 'E3.3'], [3, 'E3.4'], [3, 'E3.5'],
    [4, 'E4.1'],
  ];
  for (const [stage, ex] of cases) {
    it(`generates 1000 tasks of ${ex} without errors or empty answers`, () => {
      const rng = createRng(42);
      let made = 0;
      let memo = {};
      for (let i = 0; i < 1000; i++) {
        const c = { ...ctxFor({ stage, exercise: ex }, i), memo };
        const r = generateTask(c, rng);
        expect(r).not.toBeNull();
        assertTask(r!.task);
        memo = r!.memo ?? memo;
        made++;
      }
      expect(made).toBe(1000);
    });
  }
});

describe.skipIf(!hasNouns || !hasTpl)('real templates.json', () => {
  it('validates', () => {
    expect(templates!.warnings).toEqual([]);
    expect(templates!.templates.length).toBeGreaterThan(100);
  });

  it('every template × 20 substitutions renders a non-empty answer', () => {
    const rng = createRng(7);
    const empty: string[] = [];
    for (const t of templates!.templates) {
      const cands = slotCandidates(t, dict!, { maxRank: 0, includeIrregular: true });
      if (cands.length === 0) {
        empty.push(t.id);
        continue;
      }
      for (let i = 0; i < 20; i++) {
        const n = cands[Math.floor(rng() * cands.length)];
        const r = renderTemplate(t, n, templates!);
        expect(r.answers.length, `${t.id}/${n.id}`).toBeGreaterThan(0);
        expect(r.full).not.toContain('{');
        expect(r.full).not.toContain('[[');
        expect(r.ru).toContain('[');
      }
    }
    // report but do not fail on templates without candidates
    if (empty.length) console.warn(`templates without candidates: ${empty.length}`, empty.slice(0, 30));
    expect(empty.length).toBeLessThan(templates!.templates.length * 0.1);
  });

  for (const [stage, ex] of [[5, 'E5.1'], [5, 'E5.2'], [5, 'E5.3'], [5, 'E5.4'], [6, 'E6']] as const) {
    it(`generates 1000 ${ex} sentence tasks`, () => {
      const rng = createRng(11);
      let memo = {};
      for (let i = 0; i < 1000; i++) {
        const r = generateTask({ ...ctxFor({ stage, exercise: ex }, i), memo }, rng);
        expect(r).not.toBeNull();
        assertTask(r!.task);
        memo = r!.memo ?? memo;
      }
    });
  }

  it('runs a full stage-6 session with the real data', () => {
    const deps = { dict, templates, settings: defaultSettings(), today: TODAY };
    let s = createSession({ stage: 6, length: 10, seed: 5 }, emptyProgress('x'), deps);
    let guard = 0;
    while (s.phase !== 'done' && guard++ < 200) {
      const t = s.task!;
      if (t.kind !== 'sentence') throw new Error('expected sentence');
      const step = t.steps[s.stepIndex];
      if (step === 'vzor') s = answer(s, { kind: 'vzor', value: t.lexeme.vzor }, deps, { rtMs: 1000, nowIso: 'x' });
      else if (step === 'case') s = answer(s, { kind: 'case', value: t.cell.case, number: t.cell.number }, deps, { rtMs: 1000, nowIso: 'x' });
      else {
        s = answer(s, { kind: 'text', value: t.answers[0] }, deps, { rtMs: 1000, nowIso: 'x' });
        s = next(s, deps);
      }
    }
    expect(s.phase).toBe('done');
    expect(s.records.every((r) => r.correct)).toBe(true);
  });
});

/**
 * Reference slot semantics, copied from scripts/validate-templates.mjs `candidates()`
 * (keep in sync): the engine must produce exactly the same candidate set for every template.
 */
function validatorCandidates(t: Template, nouns: Noun[]): Set<string> {
  const s = t.slot;
  const inc = s.include && new Set(s.include);
  const sets = s.sets?.length ? new Set(s.sets) : null;
  const out = nouns.filter((n) => {
    if (inc && inc.has(n.lemma)) {
      /* explicit list */
    } else if (sets) {
      if (!n.sets?.some((x) => sets.has(x))) return false;
      if ((n.tier ?? 3) > (s.maxTier ?? 2)) return false;
      if (s.gender && !s.gender.includes(n.gender)) return false;
      if (s.vzor && !s.vzor.includes(n.vzor)) return false;
      if (s.locPrep && (n.locPrep ?? 'v') !== s.locPrep) return false;
      if (s.tagsAny && !s.tagsAny.some((x) => n.tags.includes(x))) return false;
    } else if (inc) return false;
    else {
      if (s.gender && !s.gender.includes(n.gender)) return false;
      if (s.tagsAny && !s.tagsAny.some((x) => n.tags.includes(x))) return false;
      if (s.vzor && !s.vzor.includes(n.vzor)) return false;
      if (s.locPrep && (n.locPrep ?? 'v') !== s.locPrep) return false;
    }
    if (s.tagsNone && s.tagsNone.some((x) => n.tags.includes(x))) return false;
    if (s.exclude?.includes(n.lemma)) return false;
    if (s.maxRank && n.rank > s.maxRank) return false;
    const cell = n.forms?.[t.number]?.[t.case - 1];
    return Array.isArray(cell) && cell.length > 0 && !!cell[0];
  });
  return new Set(out.map((n) => n.id));
}

describe.skipIf(!hasNouns || !hasTpl)('slot semantics = scripts/validate-templates.mjs', () => {
  it('every template: engine candidates == validator candidates', () => {
    const diffs: string[] = [];
    for (const t of templates!.templates) {
      const want = validatorCandidates(t, dict!.nouns);
      const got = new Set(slotCandidates(t, dict!, { maxRank: 0 }).map((n) => n.id));
      const missing = [...want].filter((x) => !got.has(x));
      const extra = [...got].filter((x) => !want.has(x));
      if (missing.length || extra.length) diffs.push(`${t.id}: -${missing.slice(0, 3).join(',')} +${extra.slice(0, 3).join(',')}`);
    }
    expect(diffs).toEqual([]);
  });

  it('vocabulary «core» limits sentence words to tier 1 (except explicit include)', () => {
    for (const t of templates!.templates.slice(0, 200)) {
      for (const n of slotCandidates(t, dict!, { maxTier: 1 })) {
        if (!t.slot.include?.includes(n.lemma)) expect(nounTier(n), `${t.id}/${n.lemma}`).toBe(1);
      }
    }
  });

  it('stage 3 with vocab «core» uses only tier-1 words', () => {
    const rng = createRng(3);
    for (let i = 0; i < 200; i++) {
      const r = generateTask(ctxFor({ stage: 3, exercise: 'E3.2', vocab: 'core' }, i), rng);
      const t = r!.task;
      if (t.kind === 'form') expect(nounTier(dict!.byId.get(t.lexeme.id)!)).toBe(1);
    }
  });

  it('parses and indexes the dictionary fast enough', () => {
    const raw = JSON.parse(readFileSync(NOUNS, 'utf8'));
    const t0 = performance.now();
    const d = buildDictionary(raw);
    const ms = performance.now() - t0;
    expect(d.nouns.length).toBeGreaterThan(8000);
    expect(d.warnings.filter((w) => !w.includes('unknown tags'))).toEqual([]);
    console.info(`buildDictionary: ${d.nouns.length} nouns in ${ms.toFixed(0)} ms`);
    expect(ms).toBeLessThan(1500);
  });
});
