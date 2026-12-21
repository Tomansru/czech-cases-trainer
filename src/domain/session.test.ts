import { describe, expect, it } from 'vitest';
import { answer, createSession, finish, hint, memorised, next, setLevel, type SessionDeps, type SessionState } from './session';
import { summary } from './sessionSummary';
import { NOW, TODAY, fixtureDict, fixtureTemplates, progress, settings } from './__fixtures__';
import type { AnswerInput, Task } from './types';

const deps: SessionDeps = { dict: fixtureDict(), templates: fixtureTemplates(), settings: settings(), today: TODAY };
const meta = { rtMs: 2000, nowIso: NOW };

function correctInput(s: SessionState): AnswerInput {
  const t = s.task!;
  switch (t.kind) {
    case 'classify':
      return { kind: 'option', value: t.correct[0] };
    case 'form':
      return t.mode === 'choice' ? { kind: 'option', value: t.answers[0] } : { kind: 'text', value: t.answers[0] };
    case 'table':
      return { kind: 'table', values: Object.fromEntries(t.cells.map((c) => [`${c.cell.case}|${c.cell.number}`, c.answers[0]])) };
    case 'reverse':
      return { kind: 'grid', cells: t.correctCells };
    case 'sentence': {
      const step = t.steps[s.stepIndex];
      if (step === 'vzor') return { kind: 'vzor', value: t.lexeme.vzor };
      if (step === 'case') return { kind: 'case', value: t.cell.case, number: t.cell.number };
      return t.mode === 'choice' ? { kind: 'option', value: t.answers[0] } : { kind: 'text', value: t.answers[0] };
    }
  }
}

function wrongInput(t: Task): AnswerInput {
  switch (t.kind) {
    case 'classify':
      return { kind: 'option', value: t.options.find((o) => !t.correct.includes(o.id))!.id };
    case 'form':
    case 'sentence':
      return t.mode === 'choice' ? { kind: 'option', value: t.options!.find((o) => !t.answers.includes(o))! } : { kind: 'text', value: 'qqq' };
    case 'table':
      return { kind: 'table', values: {} };
    case 'reverse':
      return { kind: 'grid', cells: [] };
  }
}

function play(s: SessionState, decide: (s: SessionState) => boolean, limit = 300): SessionState {
  let guard = 0;
  while (s.phase !== 'done' && guard++ < limit) {
    if (s.phase === 'memorise') s = memorised(s);
    else if (s.phase === 'question') {
      const t = s.task!;
      const ok = decide(s);
      s = answer(s, ok ? correctInput(s) : wrongInput(t), deps, meta);
    } else s = next(s, deps);
  }
  return s;
}

describe('session state machine', () => {
  it('stage 0: 10 correct answers → done, no errors round', () => {
    let s = createSession({ stage: 0, length: 10, seed: 1 }, progress(), deps);
    expect(s.phase).toBe('question');
    s = play(s, () => true);
    const sum = summary(s);
    expect(sum).toMatchObject({ answered: 10, correct: 10, accuracy: 1, bestStreak: 10 });
    expect(s.progress.simple['E0.1'] || s.progress.simple['E0.2']).toBeDefined();
    expect(s.progress.days['2026-12-18'].answers).toBe(10);
  });

  it('errors round repeats every failed task once', () => {
    let s = createSession({ stage: 0, length: 6, seed: 2 }, progress(), deps);
    let i = 0;
    s = play(s, (st) => st.task!.origin === 'errors' || i++ % 2 === 0);
    const sum = summary(s);
    const errorsRound = s.records.filter((r) => r.origin === 'errors');
    expect(errorsRound).toHaveLength(3);
    expect(sum.mistakes).toHaveLength(3);
    expect(sum.pendingErrors).toBe(0);
  });

  it('finish() goes to the errors round, finish(skipErrors) stops', () => {
    let s = createSession({ stage: 0, length: 0, seed: 3 }, progress(), deps);
    s = answer(s, wrongInput(s.task!), deps, meta);
    s = next(s, deps);
    s = finish(s, deps);
    expect(s.phase).toBe('question');
    expect(s.part).toBe('errors');
    expect(s.task!.origin).toBe('errors');
    const s2 = finish(createSession({ stage: 0, length: 0, seed: 3 }, progress(), deps), deps, { skipErrors: true });
    expect(s2.phase).toBe('done');
  });

  it('wrong form answer re-queues the cell after 3–5 tasks', () => {
    let s = memorised(createSession({ stage: 2, exercise: 'E2.3', vzory: ['žena'], usePortions: false, length: 20, seed: 4 }, progress(), deps));
    const first = s.task as Extract<Task, { kind: 'form' }>;
    s = answer(s, { kind: 'text', value: 'qqq' }, deps, meta);
    expect(s.feedback!.correct).toBe(false);
    expect(s.repeats).toHaveLength(1);
    const at = s.repeats[0].at;
    expect(at - first.seq).toBeGreaterThanOrEqual(3);
    expect(at - first.seq).toBeLessThanOrEqual(5);
    s = next(s, deps);
    let seen = false;
    for (let k = 0; k < 6; k++) {
      const t = s.task as Extract<Task, { kind: 'form' }>;
      if (t.origin === 'repeat') {
        expect(t.cell).toEqual(first.cell);
        expect(t.seq).toBe(at);
        seen = true;
        break;
      }
      s = next(answer(s, correctInput(s), deps, meta), deps);
    }
    expect(seen).toBe(true);
  });

  it('empty input is ignored', () => {
    const s = memorised(createSession({ stage: 2, exercise: 'E2.3', length: 5, seed: 5 }, progress(), deps));
    expect(answer(s, { kind: 'text', value: '   ' }, deps, meta)).toBe(s);
  });

  it('diacritics forgiven by default, not counted as fully correct', () => {
    let s = memorised(createSession({ stage: 2, exercise: 'E2.3', vzory: ['pán'], usePortions: false, cases: [7], number: 'sg', length: 5, seed: 6 }, progress(), deps));
    s = answer(s, { kind: 'text', value: 'panem' }, deps, meta);
    expect(s.feedback!.status).toBe('diacritics');
    expect(s.feedback!.correct).toBe(false);
    expect(s.progress.diacriticSlips).toBe(1);
    expect(s.progress.units.pattern['pán|7|sg'].correct).toBe(1);
    const strict = { ...deps, settings: { ...deps.settings, forgiveDiacritics: false } };
    let s2 = memorised(createSession({ stage: 2, exercise: 'E2.3', vzory: ['pán'], usePortions: false, cases: [7], number: 'sg', length: 5, seed: 6 }, progress(), strict));
    s2 = answer(s2, { kind: 'text', value: 'panem' }, strict, meta);
    expect(s2.feedback!.status).toBe('wrong');
  });

  it('hints: reveal supports, then give up; hinted answers are not fully correct', () => {
    let s = createSession({ stage: 3, exercise: 'E3.2', level: 4, length: 5, seed: 7 }, progress(), deps);
    expect(s.supports!.vzor).toBe(false);
    s = hint(s, deps, meta);
    expect(s.supports!.vzor).toBe(true);
    expect(s.revealed).toEqual(['vzor']);
    s = answer(s, correctInput(s), deps, meta);
    expect(s.feedback!.hinted).toBe(true);
    expect(s.feedback!.correct).toBe(false);
    let g = createSession({ stage: 3, exercise: 'E3.2', level: 4, length: 5, seed: 8 }, progress(), deps);
    for (let i = 0; i < 5 && g.phase === 'question'; i++) g = hint(g, deps, meta);
    expect(g.phase).toBe('feedback');
    expect(g.feedback!.gaveUp).toBe(true);
  });

  it('feedback for apply tasks includes the pattern form and rules', () => {
    let s = createSession({ stage: 3, exercise: 'E3.2', vzory: ['pán'], cases: [2], number: 'sg', length: 3, seed: 9 }, progress(), deps);
    s = answer(s, { kind: 'text', value: 'qqq' }, deps, meta);
    const f = s.feedback!.form!;
    expect(f.pattern).toMatchObject({ vzor: 'pán', form: 'pána' });
    expect(f.expected.length).toBeGreaterThan(0);
    expect(f.cheat?.id).toBe('acc');
  });

  it('auto level promotion after 8/10 with last 4 correct', () => {
    let s = createSession({ stage: 3, exercise: 'E3.2', vzory: ['žena'], length: 12, seed: 10, errorsRound: false }, progress(), deps);
    s = play(s, () => true);
    expect(s.levelChanges[0]).toMatchObject({ scope: 'm3:žena', from: 1, to: 2 });
    expect(s.progress.levels['m3:žena'].level).toBe(2);
  });

  it('setLevel fixes the level (auto off)', () => {
    const s = createSession({ stage: 3, exercise: 'E3.2', vzory: ['žena'], length: 3, seed: 10 }, progress(), deps);
    const s2 = setLevel(s, 'm3:žena', 3);
    expect(s2.progress.levels['m3:žena']).toEqual({ level: 3, auto: false, window: [] });
    expect(setLevel(s2, 'm3:žena', 'auto').progress.levels['m3:žena'].auto).toBe(true);
  });

  it('stage 6: three steps, a wrong step does not block, events go to three layers', () => {
    let s = createSession({ stage: 6, level: 6, length: 1, seed: 11, errorsRound: false }, progress(), deps);
    const t = s.task as Extract<Task, { kind: 'sentence' }>;
    expect(t.steps).toEqual(['vzor', 'case', 'form']);
    const wrongVzor = t.vzorOptions!.find((v) => v !== t.lexeme.vzor)!;
    s = answer(s, { kind: 'vzor', value: wrongVzor }, deps, meta);
    expect(s.phase).toBe('question');
    expect(s.stepFeedback).toMatchObject({ step: 'vzor', correct: false, expected: t.lexeme.vzor });
    s = answer(s, { kind: 'case', value: t.cell.case, number: t.cell.number }, deps, meta);
    expect(s.stepIndex).toBe(2);
    s = answer(s, { kind: 'text', value: t.answers[0] }, deps, meta);
    expect(s.phase).toBe('feedback');
    expect(s.feedback!.correct).toBe(false);
    expect(s.feedback!.sentence!.chain.map((c) => c.correct)).toEqual([false, true, true]);
    expect(s.progress.units.vzorPick[t.lexeme.vzor].wrong).toBe(1);
    expect(s.progress.units.recog[`${t.cell.case}|${t.cell.number}`].correct).toBe(1);
    const applyKey = `${t.cell.vzor}|${t.cell.case}|${t.cell.number}`;
    expect(s.progress.units.apply[applyKey].correct).toBe(1);
    expect(s.progress.confusion[t.lexeme.vzor][wrongVzor]).toBe(1);
    expect(s.progress.days['2026-12-18'].answers).toBe(1);
  });

  it('stage 5 L5+: wrong-case form counts as recognition error', () => {
    let s = createSession({ stage: 5, exercise: 'E5.2', level: 5, cases: [3], number: 'sg', length: 1, seed: 12, errorsRound: false }, progress(), deps);
    const t = s.task as Extract<Task, { kind: 'sentence' }>;
    const noun = deps.dict!.byId.get(t.lexeme.id)!;
    const other = noun.forms.sg[6][0]; // instrumental
    s = answer(s, { kind: 'text', value: other }, deps, meta);
    expect(s.feedback!.sentence!.wrongCaseNote).toMatch(/7\. pád/);
    expect(s.progress.units.recog['3|sg'].wrong).toBe(1);
  });

  it('review: nothing due → empty; due units → tasks for them', () => {
    expect(createSession({ stage: 'review' }, progress(), deps).emptyReason).toBe('nothingDue');
    const p = progress();
    p.units.pattern['žena|2|sg'] = { box: 2, due: TODAY - 1, last: TODAY - 2, seen: 3, correct: 2, wrong: 1, streak: 1, ema: 0.6 };
    p.units.apply['hrad|6|sg'] = { box: 3, due: TODAY, last: TODAY - 3, seen: 4, correct: 4, wrong: 0, streak: 4, ema: 1 };
    const s = createSession({ stage: 'review', seed: 13 }, p, deps);
    expect(s.length).toBe(2);
    const kinds = new Set<string>();
    play(s, (st) => {
      const t = st.task!;
      if (t.kind === 'form') kinds.add(`${t.layer}:${t.cell.vzor}`);
      return true;
    });
    expect(kinds).toEqual(new Set(['pattern:žena', 'apply:hrad']));
  });

  it('stages 3–6 without data → done with a reason', () => {
    const noData = { ...deps, dict: null, templates: null };
    expect(createSession({ stage: 3 }, progress(), noData).emptyReason).toBe('noDictionary');
    expect(createSession({ stage: 5 }, progress(), { ...deps, templates: null }).emptyReason).toBe('noTemplates');
  });

  it('state is JSON-serializable and resumable', () => {
    let s = createSession({ stage: 4, length: 5, seed: 14 }, progress(), deps);
    s = answer(s, correctInput(s), deps, meta);
    const restored = JSON.parse(JSON.stringify(s)) as SessionState;
    expect(next(restored, deps).task).toEqual(next(s, deps).task);
  });

  it('a long mixed session runs to the end for every stage', () => {
    for (const stage of [0, 1, 2, 3, 4, 5, 6] as const) {
      let k = 0;
      let s = createSession({ stage, length: 30, seed: 100 + stage }, progress(), deps);
      s = play(s, () => k++ % 3 !== 0, 500);
      expect(s.phase, `stage ${stage}`).toBe('done');
      expect(summary(s).answered).toBeGreaterThanOrEqual(30);
    }
  });
});

describe('stage 2: «Запомните» card, then questions without the table', () => {
  const cellsOf = (s: SessionState) => s.memorise!.cells.map((c) => `${c.case}${c.number}`).join(',');

  it('appears exactly once per newly opened portion and does not touch scoring', () => {
    let s = createSession({ stage: 2, exercise: 'E2.3', vzory: ['pán'], length: 40, seed: 21, errorsRound: false }, progress(), deps);
    expect(s.phase).toBe('memorise');
    const cards: string[] = [];
    let guard = 0;
    while (s.phase !== 'done' && guard++ < 300) {
      if (s.phase === 'memorise') {
        cards.push(cellsOf(s));
        // not a task: answers and hints are ignored, nothing is recorded
        expect(answer(s, correctInput(s), deps, meta)).toBe(s);
        expect(hint(s, deps, meta)).toBe(s);
        const after = memorised(s);
        expect(after.phase).toBe('question');
        expect(after.memorise).toBeNull();
        expect(after.progress).toBe(s.progress);
        expect(after.records).toBe(s.records);
        expect(after.mainAnswered).toBe(s.mainAnswered);
        expect(after.task).toBe(s.task);
        s = after;
      } else if (s.phase === 'question') {
        expect(s.supports!.table).toBe(false);
        s = answer(s, correctInput(s), deps, meta);
      } else s = next(s, deps);
    }
    expect(s.phase).toBe('done');
    const portions = ['1sg,4sg,2sg', '6sg,3sg,7sg', '5sg', '1pl,4pl,2pl', '6pl,3pl,7pl,5pl'];
    expect(cards.length).toBeGreaterThanOrEqual(2);
    expect(cards).toEqual(portions.slice(0, cards.length));
    const sum = summary(s);
    expect(sum.answered).toBe(40);
    expect(sum.correct).toBe(40);
    expect(s.records).toHaveLength(40);
    // a single level: no level window, no banners
    expect(s.levelChanges).toEqual([]);
    expect(Object.keys(s.progress.levels)).toEqual([]);
  });

  it('with portions off: one card with the whole table on first contact', () => {
    let s = createSession({ stage: 2, exercise: 'E2.3', vzory: ['žena'], usePortions: false, number: 'sg', length: 10, seed: 22 }, progress(), deps);
    expect(s.phase).toBe('memorise');
    expect(cellsOf(s)).toBe('1sg,2sg,3sg,4sg,5sg,6sg,7sg');
    s = memorised(s);
    let cards = 0;
    while (s.phase !== 'done') {
      if (s.phase === 'memorise') {
        cards++;
        s = memorised(s);
      } else s = s.phase === 'question' ? answer(s, correctInput(s), deps, meta) : next(s, deps);
    }
    expect(cards).toBe(0);
    // a later session on the same vzor: no card
    const again = createSession({ stage: 2, exercise: 'E2.3', vzory: ['žena'], usePortions: false, number: 'sg', length: 10, seed: 23 }, s.progress, deps);
    expect(again.phase).toBe('question');
  });

  it('a hinted answer (table through «Подсказка») does not advance the cell; it comes back in the same session', () => {
    let s = memorised(createSession({ stage: 2, exercise: 'E2.3', vzory: ['pán'], length: 20, seed: 24 }, progress(), deps));
    const first = s.task as Extract<Task, { kind: 'form' }>;
    expect(s.supports).toMatchObject({ table: false, cell: false });
    s = hint(s, deps, meta);
    expect(s.revealed).toEqual(['table']);
    s = answer(s, correctInput(s), deps, meta);
    expect(s.feedback).toMatchObject({ hinted: true, correct: false });
    const key = `${first.cell.vzor}|${first.cell.case}|${first.cell.number}`;
    expect(s.progress.units.pattern[key]).toMatchObject({ box: 1, due: TODAY });
    let back = false;
    s = next(s, deps);
    for (let k = 0; k < 8 && s.phase !== 'done'; k++) {
      if (s.phase === 'memorise') s = memorised(s);
      const t = s.task as Extract<Task, { kind: 'form' }>;
      if (t.origin === 'repeat' && t.cell.case === first.cell.case && t.cell.number === first.cell.number) {
        back = true;
        break;
      }
      s = next(answer(s, correctInput(s), deps, meta), deps);
    }
    expect(back).toBe(true);
  });
});
