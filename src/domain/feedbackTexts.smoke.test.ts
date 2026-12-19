/**
 * Scans every Russian/Czech text of tasks and feedback (explanations, rules, chains) produced from the real data
 * for artefacts: "?" placeholders, "undefined"/"null"/"NaN", doubled punctuation, empty brackets. Skipped without data files.
 */
import { describe, expect, it } from 'vitest';
import { existsSync, readFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildDictionary } from './dictionary';
import { buildTemplateSet } from './templates';
import type { TemplatesFile } from './types';
import { defaultSettings, emptyProgress } from './progress';
import { explainVzorChoice } from './consonants';
import { answer, createSession, hint, next, type SessionState } from './session';

const NOUNS = resolve(import.meta.dirname, '../../public/data/nouns.json');
const TPL = resolve(import.meta.dirname, '../../public/data/templates.json');
const has = existsSync(NOUNS) && existsSync(TPL);
const dict = has ? buildDictionary(JSON.parse(readFileSync(NOUNS, 'utf8'))) : null;
const templates = has ? buildTemplateSet(JSON.parse(readFileSync(TPL, 'utf8')) as TemplatesFile) : null;
const deps = { dict, templates, settings: { ...defaultSettings(), maxRank: 0 as const, includeIrregular: true }, today: 20805 };
const meta = { rtMs: 1000, nowIso: '2026-12-19T00:00:00Z' };

function strings(v: unknown, out: string[] = []): string[] {
  if (typeof v === 'string') out.push(v);
  else if (Array.isArray(v)) v.forEach((x) => strings(x, out));
  else if (v && typeof v === 'object') {
    // an E0.2 pair keeps its raw sentence with «{slot}»; the rendered one is in the task subject
    const isPair = 'ruCase' in v;
    Object.entries(v).forEach(([k, x]) => (isPair && k === 'cs' ? undefined : strings(x, out)));
  }
  return out;
}

/** artefact patterns; "?" is allowed only in real question forms (kdo? co?, (чем?), …?) */
const BAD: [string, RegExp][] = [
  ['undefined/null/NaN', /\b(undefined|null|NaN|\[object)/],
  ['double dot', /(^|[^.])\.\.(?!\.)/],
  ['double comma/space', /,,|\s{2,}|, ,|\s,|\s\.(\s|$)/],
  ['placeholder ?', /(бы|было бы|→|вместо|форма)\s+\?(\s|$|[.,])/],
  ['empty brackets', /\(\s*\)|\[\s*\]|«\s*»|\{\w*\}/],
  ['pad dot dot', /pád\.\./],
];

function drive(config: Parameters<typeof createSession>[0], wrongEvery: number): string[] {
  const texts: string[] = [];
  let s: SessionState = createSession(config, emptyProgress('x'), deps, config.seed);
  let guard = 0;
  let n = 0;
  while (s.phase !== 'done' && guard++ < 500) {
    const t = s.task;
    if (!t) break;
    if (s.phase === 'feedback') {
      texts.push(...strings(s.feedback), ...strings(t));
      s = next(s, deps);
      continue;
    }
    const giveUp = ++n % wrongEvery === 0;
    if (giveUp) {
      let g = 0;
      while (s.phase === 'question' && g++ < 12) s = hint(s, deps, meta);
      continue;
    }
    if (t.kind === 'classify') s = answer(s, { kind: 'option', value: t.correct[0] }, deps, meta);
    else if (t.kind === 'form') s = answer(s, t.mode === 'choice' ? { kind: 'option', value: t.answers[0] } : { kind: 'text', value: t.answers[0] }, deps, meta);
    else if (t.kind === 'sentence') {
      const step = t.steps[s.stepIndex];
      if (step === 'vzor') s = answer(s, { kind: 'vzor', value: t.lexeme.vzor }, deps, meta);
      else if (step === 'case') s = answer(s, { kind: 'case', value: t.cell.case, number: t.cell.number }, deps, meta);
      else s = answer(s, t.mode === 'choice' ? { kind: 'option', value: t.answers[0] } : { kind: 'text', value: t.answers[0] }, deps, meta);
    } else {
      let g = 0;
      while (s.phase === 'question' && g++ < 12) s = hint(s, deps, meta);
    }
    if (s.phase === 'question' && s.stepFeedback) s = next(s, deps);
  }
  return texts;
}

describe.skipIf(!has)('feedback / task texts on real data', () => {
  it('have no artefacts (300 tasks per stage, right and given-up answers)', () => {
    const found = new Map<string, string>();
    let total = 0;
    for (const stage of [0, 1, 2, 3, 4, 5, 6] as const) {
      for (const seed of [1, 2, 3]) {
        for (const wrongEvery of [2, 1000]) {
          const texts = drive({ stage, length: 50, seed: seed * 7 + stage } as never, wrongEvery);
          total += texts.length;
          for (const x of texts) for (const [name, re] of BAD) if (re.test(x)) found.set(`${name}: ${x}`, x);
        }
      }
    }
    expect(total).toBeGreaterThan(1000);
    expect([...found.keys()].slice(0, 20)).toEqual([]);
  });

  it('explainVzorChoice never prints a "?" placeholder', () => {
    const bad: string[] = [];
    for (const n of dict!.nouns) {
      const t = explainVzorChoice(n.lemma, n.gender, n.vzor, n.forms.sg[1]?.[0]);
      for (const [name, re] of BAD) if (re.test(t)) bad.push(`${name}: ${t}`);
    }
    expect(bad.slice(0, 10)).toEqual([]);
  });
});
