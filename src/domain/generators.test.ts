import { describe, expect, it } from 'vitest';
import { generateTask, isE15Available, type GenContext, type SessionConfig } from './generators';
import { createRng } from './rng';
import { TODAY, fixtureDict, fixtureTemplates, progress, settings } from './__fixtures__';
import type { ExerciseId, Task } from './types';
import { normalize } from './normalize';

const dict = fixtureDict();
const templates = fixtureTemplates();

function run(config: SessionConfig, n = 500, seed = 1): Task[] {
  const rng = createRng(seed);
  const out: Task[] = [];
  let memo = {};
  const history: GenContext['history'][number][] = [];
  for (let i = 0; i < n; i++) {
    const ctx: GenContext = {
      config, progress: progress(), settings: { ...settings(), maxRank: 0 }, dict, templates, today: TODAY,
      history, seq: i, memo, newUsed: 0, newLimit: 6, origin: 'main',
    };
    const r = generateTask(ctx, rng);
    if (!r) throw new Error(`no task for ${JSON.stringify(config)} at ${i}`);
    memo = r.memo ?? memo;
    out.push(r.task);
    const t = r.task;
    history.push({
      seq: i, exercise: t.exercise,
      ...(t.kind === 'form' || t.kind === 'sentence' ? { vzor: t.cell.vzor, case: t.cell.case, number: t.cell.number, wordId: t.lexeme.id, unit: `x:${t.cell.vzor}|${t.cell.case}|${t.cell.number}` } : {}),
      ...(t.kind === 'classify' && t.exercise.startsWith('E0') ? { case: Number(t.correct[0]) as 1 } : {}),
    });
  }
  return out;
}

function valid(t: Task) {
  switch (t.kind) {
    case 'classify':
      expect(t.options.map((o) => o.id)).toEqual(expect.arrayContaining(t.correct));
      expect(t.explain.length).toBeGreaterThan(0);
      break;
    case 'form':
    case 'sentence':
      expect(t.answers.length).toBeGreaterThan(0);
      if (t.options) {
        expect(t.options).toHaveLength(4);
        expect(new Set(t.options.map(normalize)).size).toBe(4);
      }
      break;
    case 'table':
      expect(t.cells.length).toBeGreaterThan(0);
      break;
    case 'reverse':
      expect(t.correctCells.length).toBeGreaterThan(0);
      expect(t.correctCells.some((c) => c.case === t.source.case && c.number === t.source.number)).toBe(true);
  }
}

const exercises: [SessionConfig['stage'], ExerciseId | 'auto'][] = [
  [0, 'auto'], [0, 'E0.1'], [0, 'E0.2'], [0, 'E0.3'],
  [1, 'auto'], [1, 'E1.1'], [1, 'E1.2'], [1, 'E1.3'], [1, 'E1.4'],
  [2, 'auto'], [2, 'E2.2'], [2, 'E2.3'], [2, 'E2.4'], [2, 'E2.5'],
  [3, 'auto'], [3, 'E3.1'], [3, 'E3.2'], [3, 'E3.3'], [3, 'E3.4'], [3, 'E3.5'],
  [4, 'auto'], [4, 'E4.1'],
  [5, 'auto'], [5, 'E5.1'], [5, 'E5.2'], [5, 'E5.3'], [5, 'E5.4'],
  [6, 'auto'],
];

describe('generators: 500 tasks per exercise on the fixture', () => {
  it.each(exercises)('stage %s %s', (stage, exercise) => {
    const tasks = run({ stage, exercise, usePortions: false });
    tasks.forEach(valid);
  });
});

describe('generator constraints', () => {
  it('stage 0: no case repeated twice in a row', () => {
    const t = run({ stage: 0, exercise: 'E0.2' }, 200) as Extract<Task, { kind: 'classify' }>[];
    for (let i = 1; i < t.length; i++) expect(t[i].correct[0]).not.toBe(t[i - 1].correct[0]);
  });

  it('stage 1: E1.3 options are a pair, E1.4 all vzory of gender', () => {
    for (const t of run({ stage: 1, exercise: 'E1.3' }, 100) as Extract<Task, { kind: 'classify' }>[]) expect(t.options).toHaveLength(2);
    for (const t of run({ stage: 1, exercise: 'E1.4' }, 100) as Extract<Task, { kind: 'classify' }>[])
      expect(t.options.length).toBeGreaterThanOrEqual(2);
  });

  it('stage 1: E1.5 is hidden when there are fewer traps than required', () => {
    expect(isE15Available(dict)).toBe(false);
    expect(isE15Available(dict, 2)).toBe(true);
    const t = run({ stage: 1, exercise: 'E1.5', minTraps: 2 }, 50);
    t.forEach(valid);
  });

  it('stage 2: respects portions, number and case filters', () => {
    const t = run({ stage: 2, exercise: 'E2.3', vzory: ['hrad'] }, 200) as Extract<Task, { kind: 'form' }>[];
    for (const x of t) {
      expect(x.cell.vzor).toBe('hrad');
      expect(x.cell.number).toBe('sg');
      expect([1, 4, 2]).toContain(x.cell.case);
      expect(x.layer).toBe('pattern');
      expect(x.mode).toBe('input');
    }
    const pl = run({ stage: 2, exercise: 'E2.2', usePortions: false, number: 'pl', cases: [7] }, 100) as Extract<Task, { kind: 'form' }>[];
    for (const x of pl) {
      expect(x.cell).toMatchObject({ number: 'pl', case: 7 });
      expect(x.mode === 'choice' || x.mode === 'input').toBe(true);
    }
  });

  it('stage 2 auto mode: choice while box < 2', () => {
    const t = run({ stage: 2, usePortions: false }, 100).filter((x) => x.kind === 'form') as Extract<Task, { kind: 'form' }>[];
    expect(t.every((x) => x.mode === 'choice' || x.cell.vzor === 'stavení')).toBe(true);
  });

  it('stage 3: filters by vzor, irregular off by default, no empty cells', () => {
    const t = run({ stage: 3, exercise: 'E3.2', vzory: ['pán'], includeIrregular: false }, 300) as Extract<Task, { kind: 'form' }>[];
    for (const x of t) {
      expect(x.lexeme.vzor).toBe('pán');
      expect(x.lexeme.irregular).toBe(false);
      expect(x.layer).toBe('apply');
    }
    const ids = new Set(t.map((x) => x.lexeme.id));
    expect(ids.has('Petr')).toBe(true); // sg-only names appear in sg cells
    for (const x of t) if (x.lexeme.id === 'Petr') expect(x.cell.number).toBe('sg');
  });

  it('stage 3: E3.4 series keeps one cell for 8 tasks', () => {
    const t = run({ stage: 3, exercise: 'E3.4' }, 32) as Extract<Task, { kind: 'form' }>[];
    for (let s = 0; s < 4; s++) {
      const chunk = t.slice(s * 8, s * 8 + 8);
      const cells = new Set(chunk.map((x) => `${x.cell.vzor}|${x.cell.case}|${x.cell.number}`));
      expect(cells.size).toBe(1);
    }
  });

  it('stage 4: interleaving constraints', () => {
    const t = run({ stage: 4, exercise: 'E3.2' }, 300) as Extract<Task, { kind: 'form' }>[];
    for (let i = 2; i < t.length; i++) {
      expect(t[i].cell.vzor === t[i - 1].cell.vzor && t[i].cell.vzor === t[i - 2].cell.vzor).toBe(false);
    }
    for (let i = 1; i < t.length; i++) {
      expect(t[i].cell.case === t[i - 1].cell.case && t[i].cell.number === t[i - 1].cell.number).toBe(false);
    }
    for (let i = 13; i < t.length; i++) {
      expect(new Set(t.slice(i - 13, i + 1).map((x) => x.cell.case)).size).toBeGreaterThanOrEqual(5);
    }
  });

  it('stage 4: E4.1 produces confusable pairs', () => {
    const t = run({ stage: 4, exercise: 'E4.1', genders: ['ma'] }, 40) as Extract<Task, { kind: 'form' }>[];
    for (let i = 0; i < t.length; i += 2) {
      expect(t[i].cell.vzor).toBe(t[i + 1].cell.vzor);
      expect(`${t[i].cell.case}|${t[i].cell.number}`).not.toBe(`${t[i + 1].cell.case}|${t[i + 1].cell.number}`);
    }
  });

  it('stage 5: case/number filters; caseOnly hides the case name', () => {
    const t = run({ stage: 5, exercise: 'E5.2', cases: [2, 3] }, 200) as Extract<Task, { kind: 'sentence' }>[];
    for (const x of t) {
      expect([2, 3]).toContain(x.cell.case);
      expect(x.steps).toEqual(['form']);
      expect(x.mode).toBe('input');
      expect(x.ru).toMatch(/\[.+\]/);
    }
    const c = run({ stage: 5, exercise: 'E5.3' }, 50) as Extract<Task, { kind: 'sentence' }>[];
    for (const x of c) {
      expect(x.steps).toEqual(['case']);
      expect(x.supports.caseName).toBe(false);
    }
  });

  it('stage 5: trigger filter', () => {
    const t = run({ stage: 5, exercise: 'E5.2', triggers: 'prep' }, 100) as Extract<Task, { kind: 'sentence' }>[];
    expect(t.every((x) => x.triggerKind === 'prep')).toBe(true);
  });

  it('stage 5: E5.4 contrast pairs use the same noun', () => {
    const t = run({ stage: 5, exercise: 'E5.4' }, 40) as Extract<Task, { kind: 'sentence' }>[];
    for (let i = 0; i < t.length; i += 2) {
      expect(t[i].lexeme.id).toBe(t[i + 1].lexeme.id);
      expect(t[i].cell.case).not.toBe(t[i + 1].cell.case);
    }
  });

  it('stage 6: steps by level and exam', () => {
    const t = run({ stage: 6 }, 100) as Extract<Task, { kind: 'sentence' }>[];
    for (const x of t) {
      expect(x.level).toBe(4);
      expect(x.steps).toEqual(['vzor', 'form']);
      expect(x.vzorOptions!.length).toBeGreaterThanOrEqual(2);
      expect(x.supports.vzor).toBe(false);
    }
    const l6 = run({ stage: 6, level: 6 }, 100) as Extract<Task, { kind: 'sentence' }>[];
    for (const x of l6) {
      expect(x.steps).toEqual(['vzor', 'case', 'form']);
      expect(x.vzorOptions).toHaveLength(14);
      if (x.numberFromContext) {
        expect(x.showNumber).toBe(false);
        expect(x.askNumber).toBe(true);
      }
    }
    const ex = run({ stage: 6, exam: true }, 20) as Extract<Task, { kind: 'sentence' }>[];
    for (const x of ex) expect(x.steps).toEqual(['form']);
  });

  it('is deterministic for a fixed seed', () => {
    expect(run({ stage: 3 }, 30, 7)).toEqual(run({ stage: 3 }, 30, 7));
  });

  it('returns null without data for stages that need it', () => {
    const ctx: GenContext = {
      config: { stage: 3 }, progress: progress(), settings: settings(), dict: null, templates: null, today: TODAY,
      history: [], seq: 0, memo: {}, newUsed: 0, newLimit: 6, origin: 'main',
    };
    expect(generateTask(ctx, createRng(1))).toBeNull();
    expect(generateTask({ ...ctx, config: { stage: 5 } }, createRng(1))).toBeNull();
    expect(generateTask({ ...ctx, config: { stage: 2 } }, createRng(1))).not.toBeNull();
    expect(generateTask({ ...ctx, config: { stage: 0 } }, createRng(1))).not.toBeNull();
  });
});
