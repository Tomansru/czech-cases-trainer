/**
 * Completing a task of the session (SPEC §7, §10): evaluation, progress update, hint-level window,
 * in-session repeats and the errors round. Used by the actions in session.ts.
 */
import type { AnswerInput, CellRef, Task } from './types';
import { mulberry32 } from './rng';
import { applyEvents } from './progress';
import { advancePortions } from './portions';
import { effectiveLevel, getLevelState, levelChoices, recordLevelResult, type LevelChange } from './hints';
import { repeatOffset } from './scheduler';
import { parseUnitKey, unitKey } from './cases';
import type { ForcedSpec } from './generators';
import {
  describeTask, evalCaseStep, evalClassify, evalForm, evalReverse, evalSentence, evalTable,
  expectedText, type EvalContext, type EvalResult,
} from './evaluate';
import type { AnswerMeta, SessionDeps, SessionState, TaskRecord } from './session';

export function evalCtx(s: SessionState, deps: SessionDeps, meta: AnswerMeta, gaveUp: boolean): EvalContext {
  return {
    settings: deps.settings,
    dict: deps.dict,
    rtMs: meta.rtMs,
    hinted: s.revealed.length > 0 || gaveUp,
    gaveUp,
    effectiveLevel: s.supports ? effectiveLevel(s.supports) : 1,
  };
}

function mainUnit(task: Task): { layer: 'pattern' | 'apply'; key: string; cell: CellRef } | null {
  if (task.kind === 'form') return { layer: task.layer, key: unitKey(task.cell.vzor, task.cell.case, task.cell.number), cell: task.cell };
  if (task.kind === 'sentence' && task.steps.includes('form'))
    return { layer: 'apply', key: unitKey(task.cell.vzor, task.cell.case, task.cell.number), cell: task.cell };
  if (task.kind === 'reverse')
    return { layer: task.layer, key: unitKey(task.source.vzor, task.source.case, task.source.number), cell: task.source };
  return null;
}

function retrySpec(task: Task): ForcedSpec {
  if (task.kind === 'form') return { kind: 'cell', layer: task.layer, exercise: task.exercise, cell: task.cell, wordId: task.lexeme.id };
  if (task.kind === 'sentence' && task.mode !== 'caseOnly')
    return { kind: 'cell', layer: 'apply', exercise: task.exercise, cell: task.cell, wordId: task.lexeme.id, sentence: true };
  return { kind: 'clone', task };
}

export function finishTask(
  s: SessionState,
  deps: SessionDeps,
  meta: AnswerMeta,
  input: AnswerInput | null,
  gaveUp: boolean,
): SessionState {
  const task = s.task!;
  const ctx = evalCtx(s, deps, meta, gaveUp);
  let res: EvalResult | null = null;
  switch (task.kind) {
    case 'classify':
      if (gaveUp || !input) return s;
      res = evalClassify(task, input, ctx);
      break;
    case 'form':
      res = evalForm(task, input ?? { kind: 'text', value: '' }, ctx);
      break;
    case 'table':
      if (!input) return s;
      res = evalTable(task, input, ctx);
      break;
    case 'reverse':
      if (!input) return s;
      res = evalReverse(task, input, ctx);
      break;
    case 'sentence': {
      const formInput = task.steps[s.stepIndex] === 'form' ? input : null;
      let steps = s.stepResults;
      if (gaveUp) {
        // remaining choice steps count as wrong
        steps = [...steps];
        for (let i = s.stepIndex; i < task.steps.length; i++) {
          const st = task.steps[i];
          if (st === 'vzor') steps.push({ step: 'vzor', correct: false, chosen: '', expected: task.lexeme.vzor, explain: '' });
          if (st === 'case') steps.push({ step: 'case', correct: false, chosen: '', expected: String(task.cell.case), explain: task.why });
        }
      } else if (task.steps[s.stepIndex] === 'case' && input?.kind === 'case') {
        steps = [...steps, evalCaseStep(task, input)];
      }
      res = evalSentence(task, steps, formInput ?? (gaveUp ? { kind: 'text', value: '' } : null), ctx);
      break;
    }
  }
  if (!res) return s; // empty input: nothing happens

  // ---- progress
  const touched = { ...s.boxesBefore };
  for (const e of res.events) {
    if (e.layer === 'simple') continue;
    const k = `${e.layer}#${e.key}`;
    if (!(k in touched)) touched[k] = s.progress.units[e.layer][e.key]?.box ?? 0;
  }
  let progress = applyEvents(s.progress, res.events, deps.today, meta.nowIso);
  for (const e of res.events) {
    if (e.layer === 'pattern') progress = advancePortions(progress, parseUnitKey(e.key).vzor);
  }

  // ---- hint-level window (a scope with a single level — stage 2 — has nothing to adjust)
  let banner: LevelChange | null = null;
  const levelChanges = [...s.levelChanges];
  const scope = 'scope' in task ? task.scope : null;
  const autoLevel = s.config.level === undefined || s.config.level === 'auto';
  if (scope && (task.kind === 'form' || task.kind === 'sentence') && autoLevel && levelChoices(scope).length > 0) {
    const st = getLevelState(scope, progress);
    const { state, change } = recordLevelResult(st, scope, res.feedback.correct);
    progress = { ...progress, levels: { ...progress.levels, [scope]: state } };
    if (change) {
      banner = change;
      levelChanges.push(change);
    }
  }

  // ---- in-session repeat (box 1, due today) and errors round
  let repeats = s.repeats;
  let errorQueue = s.errorQueue;
  const mu = mainUnit(task);
  if (mu && task.origin !== 'errors' && task.kind !== 'reverse') {
    const u = progress.units[mu.layer][mu.key];
    const pending = repeats.some((r) => r.unit === `${mu.layer}#${mu.key}`);
    if (u && u.due <= deps.today && !pending) {
      const r = mulberry32(s.rngState);
      const at = s.seq + repeatOffset(r.next) - 1;
      s = { ...s, rngState: r.getState() };
      repeats = [...repeats, { at, unit: `${mu.layer}#${mu.key}`, spec: retrySpec(task) }];
    }
  }
  if (!res.feedback.correct && task.origin !== 'errors') errorQueue = [...errorQueue, retrySpec(task)];

  const ok = res.feedback.status !== 'wrong' && !res.feedback.hinted;
  const streak = ok ? s.streak + 1 : 0;
  const record: TaskRecord = {
    seq: task.seq,
    exercise: task.exercise,
    origin: task.origin,
    correct: res.feedback.correct,
    status: res.feedback.status,
    prompt: describeTask(task),
    yourAnswer: res.yourAnswer,
    expected: expectedText(task),
    rtMs: meta.rtMs,
    ...(mu ? { cell: mu.cell, layer: mu.layer } : {}),
  };
  const history = s.history.slice();
  if (history.length) history[history.length - 1] = { ...history[history.length - 1], correct: res.feedback.correct };
  return {
    ...s,
    phase: 'feedback',
    feedback: res.feedback,
    stepFeedback: null,
    stepResults: res.feedback.steps ?? s.stepResults,
    progress,
    boxesBefore: touched,
    banner,
    levelChanges,
    repeats,
    errorQueue,
    history,
    streak,
    bestStreak: Math.max(s.bestStreak, streak),
    mainAnswered: s.mainAnswered + (task.origin === 'errors' ? 0 : 1),
    records: [...s.records, record],
  };
}
