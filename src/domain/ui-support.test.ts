/** Domain additions for the UI: vocabulary tiers, roadmap aggregates, manual level choice in a session. */
import { describe, expect, it } from 'vitest';
import { maxTierFor } from './vocab';
import { nounFitsSlot } from './templates';
import { allStages, recommendedStage, stage3VzorMastery, stageInfo, stageMastery, type StageInfo } from './stages';
import { vzorUnitKeys } from './mastery';
import { answer, createSession, setSessionLevel, type SessionDeps } from './session';
import { buildDictionary } from './dictionary';
import { NOW, TODAY, fixtureDict, fixtureTemplates, progress, settings } from './__fixtures__';
import type { Noun, Progress, Template } from './types';

const deps: SessionDeps = { dict: fixtureDict(), templates: fixtureTemplates(), settings: settings(), today: TODAY };
const meta = { rtMs: 1500, nowIso: NOW };

describe('vocabulary tiers', () => {
  it('vocabulary size → highest tier', () => {
    expect(maxTierFor('core')).toBe(1);
    expect(maxTierFor('extended')).toBe(2);
    expect(maxTierFor('all')).toBe(0);
  });

  it('buildDictionary requires a valid tier', () => {
    const base = { lemma: 'x', gender: 'mi', vzor: 'hrad', tags: [], forms: { sg: Array(7).fill(['x']), pl: Array(7).fill(['xy']) } };
    const d = buildDictionary([{ ...base, id: 'a', tier: 2 }, { ...base, id: 'b', tier: 7 }, { ...base, id: 'c' }]);
    expect(d.byId.get('a')!.tier).toBe(2);
    expect(d.byId.has('b')).toBe(false);
    expect(d.byId.has('c')).toBe(false);
    expect(d.warnings).toHaveLength(2);
  });

  it('slot filter honours maxTier except for explicitly included words', () => {
    const n = { ...fixtureDict().byId.get('hrad')!, tier: 3 } as Noun;
    const t = { slot: {}, case: 2, number: 'sg' } as unknown as Template;
    expect(nounFitsSlot(t, n, {})).toBe(true);
    expect(nounFitsSlot(t, n, { maxTier: 2 })).toBe(false);
    const inc = { slot: { include: ['hrad'] }, case: 2, number: 'sg' } as unknown as Template;
    expect(nounFitsSlot(inc, n, { maxTier: 1 })).toBe(true);
  });

  it('stage 3 with vocab «core» picks only tier-1 words (fallback to all when empty)', () => {
    const raw = fixtureDict().nouns.map((n) => ({ ...n, tier: n.lemma === 'kluk' ? 1 : 3 }));
    const dict = buildDictionary(raw);
    const d2: SessionDeps = { ...deps, dict };
    const s = createSession({ stage: 3, exercise: 'E3.2', vzory: ['pán'], vocab: 'core', length: 5, seed: 11 }, progress(), d2);
    expect(s.task!.kind).toBe('form');
    expect((s.task as Extract<typeof s.task, { kind: 'form' }>)!.lexeme.lemma).toBe('kluk');
    // no tier-1 word of the pattern → limits relaxed, the session still works
    const s2 = createSession({ stage: 3, exercise: 'E3.2', vzory: ['hrad'], vocab: 'core', length: 5, seed: 11 }, progress(), d2);
    expect(s2.task).not.toBeNull();
  });
});

describe('roadmap aggregates', () => {
  it('empty progress: everything new, stage 0 recommended', () => {
    const st = allStages(progress());
    expect(st.every((s) => s.status === 'new' && s.mastery === 0)).toBe(true);
    expect(recommendedStage(st)).toBe(0);
  });

  it('stage 0 mastery from simple stats', () => {
    const p: Progress = progress();
    const full = { recent: Array(20).fill(true), seen: 20, correct: 20 };
    p.simple = { 'E0.1': full, 'E0.2': full };
    expect(stageMastery(p, 0)).toBe(1);
    expect(stageInfo(p, 0).status).toBe('done');
    p.simple['E0.2'] = { recent: Array(7).fill(true), seen: 7, correct: 7 };
    expect(stageMastery(p, 0)).toBeCloseTo((1 + 0.5) / 2);
    expect(stageInfo(p, 0).status).toBe('progress');
    // E0.2 is mastered at 14 of the last 20, E0.1 at 18
    p.simple['E0.2'] = { recent: [...Array(14).fill(true), ...Array(6).fill(false)], seen: 20, correct: 14 };
    expect(stageMastery(p, 0)).toBe(1);
    p.simple['E0.1'] = { recent: [...Array(14).fill(true), ...Array(6).fill(false)], seen: 20, correct: 14 };
    expect(stageMastery(p, 0)).toBeCloseTo((14 / 18 + 1) / 2);
  });

  it('stage 3: 12 of 14 cells of a pattern in box ≥ 3 = mastered', () => {
    const p: Progress = progress();
    const u = { box: 3 as const, due: 0, last: 0, seen: 3, correct: 3, wrong: 0, streak: 3, ema: 1 };
    for (const k of vzorUnitKeys('pán').slice(0, 6)) p.units.apply[k] = u;
    expect(stage3VzorMastery(p, 'pán')).toBeCloseTo(0.5);
    for (const k of vzorUnitKeys('pán').slice(0, 12)) p.units.apply[k] = u;
    expect(stage3VzorMastery(p, 'pán')).toBe(1);
    expect(stageMastery(p, 3)).toBeCloseTo(1 / 14);
  });

  it('recommended: first unfinished; ≥ 70 % lets you move on if the next one is untouched', () => {
    const mk = (m: number[], started: boolean[]): StageInfo[] =>
      m.map((x, i) => ({ id: i as StageInfo['id'], mastery: x, started: started[i], status: x >= 1 ? 'done' : started[i] ? 'progress' : 'new' }));
    expect(recommendedStage(mk([1, 0.5, 0, 0, 0, 0, 0], [true, true, false, false, false, false, false]))).toBe(1);
    expect(recommendedStage(mk([1, 0.8, 0, 0, 0, 0, 0], [true, true, false, false, false, false, false]))).toBe(2);
    expect(recommendedStage(mk([1, 0.8, 0.1, 0, 0, 0, 0], [true, true, true, false, false, false, false]))).toBe(1);
    expect(recommendedStage(mk([1, 1, 1, 1, 1, 1, 1], Array(7).fill(true)))).toBe(6);
  });
});

describe('setSessionLevel', () => {
  it('applies a manual level to an untouched form task and fixes the scope', () => {
    let s = createSession({ stage: 3, exercise: 'E3.2', vzory: ['pán'], length: 5, seed: 3 }, progress(), deps);
    expect(s.task!.kind).toBe('form');
    s = setSessionLevel(s, 3);
    const t = s.task as Extract<typeof s.task, { kind: 'form' }>;
    expect(t!.level).toBe(3);
    expect(s.supports).toMatchObject({ table: false, cell: false, vzor: true });
    expect(s.progress.levels['m3:pán']).toMatchObject({ level: 3, auto: false });
    s = setSessionLevel(s, 'auto');
    expect(s.progress.levels['m3:pán'].auto).toBe(true);
    expect(s.config.level).toBe('auto');
  });

  it('does not change a task after a hint was revealed, but changes the config', () => {
    let s = createSession({ stage: 3, exercise: 'E3.2', vzory: ['pán'], length: 5, seed: 3, level: 3 }, progress(), deps);
    s = { ...s, revealed: ['table'] };
    const before = s.task;
    s = setSessionLevel(s, 1);
    expect(s.task).toBe(before);
    expect(s.config.level).toBe(1);
  });

  it('stage 6: switching to exam / back to L5 rebuilds the steps of an untouched task', () => {
    let s = createSession({ stage: 6, length: 5, seed: 8, level: 4 }, progress(), deps);
    const t0 = s.task as Extract<typeof s.task, { kind: 'sentence' }>;
    expect(t0!.steps).toEqual(['vzor', 'form']);
    s = setSessionLevel(s, 'exam');
    const t1 = s.task as Extract<typeof s.task, { kind: 'sentence' }>;
    expect(t1!.steps).toEqual(['form']);
    expect(t1!.exam).toBe(true);
    expect(s.config.exam).toBe(true);
    s = setSessionLevel(s, 5);
    const t2 = s.task as Extract<typeof s.task, { kind: 'sentence' }>;
    expect(t2!.steps).toEqual(['vzor', 'case', 'form']);
    expect(t2!.exam).toBeUndefined();
    expect(s.config.exam).toBe(false);
    // after the first step the task is no longer rebuilt
    s = answer(s, { kind: 'vzor', value: t2!.lexeme.vzor }, deps, meta);
    const t3 = s.task;
    s = setSessionLevel(s, 4);
    expect(s.task).toBe(t3);
  });
});

describe('slot semantics with sets (SPEC §5.3.4)', () => {
  const kluk = () => ({ ...fixtureDict().byId.get('kluk')!, sets: ['young'] }) as Noun;
  const T = (slot: Template['slot']) => ({ slot, case: 2, number: 'sg' }) as unknown as Template;
  it('words from sets obey gender and maxTier (default 2)', () => {
    expect(nounFitsSlot(T({ sets: ['young'] }), { ...kluk(), tier: 2 })).toBe(true);
    expect(nounFitsSlot(T({ sets: ['young'] }), { ...kluk(), tier: 3 })).toBe(false); // default maxTier 2
    expect(nounFitsSlot(T({ sets: ['young'], maxTier: 3 }), { ...kluk(), tier: 3 })).toBe(true);
    expect(nounFitsSlot(T({ sets: ['young'], gender: ['f'] }), kluk())).toBe(false);
  });
  it('include ignores gender / sets / tier; exclude applies to everyone', () => {
    const n = { ...kluk(), tier: 3 } as Noun;
    expect(nounFitsSlot(T({ include: ['kluk'], sets: ['dish'], gender: ['f'] }), n)).toBe(true);
    expect(nounFitsSlot(T({ include: ['kluk'], exclude: ['kluk'] }), n)).toBe(false);
  });
});

describe('repeatErrors', () => {
  it('runs the errors left in the queue of a finished session', async () => {
    const { finish, repeatErrors } = await import('./session');
    let s = createSession({ stage: 3, exercise: 'E3.2', vzory: ['pán'], length: 3, seed: 4, errorsRound: false }, progress(), deps);
    s = answer(s, { kind: 'text', value: 'xxx' }, deps, meta);
    s = finish(s, deps);
    expect(s.phase).toBe('done');
    expect(s.errorQueue.length).toBeGreaterThan(0);
    const r = repeatErrors(s, deps);
    expect(r.phase).toBe('question');
    expect(r.part).toBe('errors');
    expect(r.task!.origin).toBe('errors');
    expect(repeatErrors(r, deps)).toBe(r); // not done → unchanged
  });
});
