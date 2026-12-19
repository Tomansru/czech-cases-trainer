/**
 * Exercise session as a pure state machine (SPEC §7, §10).
 *
 *   let s = createSession(config, progress, deps);       // phase 'question' (or 'done' + emptyReason)
 *   s = answer(s, input, deps, { rtMs, nowIso });        // → 'feedback' (or next step of a multi-step task)
 *   s = hint(s);                                          // reveal next support / give up
 *   s = next(s, deps);                                    // → next 'question' or 'done'
 *   summary(s);
 *
 * All functions return a NEW state; the state is plain JSON (can be saved to localStorage).
 * `state.progress` is the updated progress — persist it after every answer.
 */
import type {
  AnswerEvent, AnswerInput, Box, CellRef, Layer, Level, Progress, Settings, SupportKey, Supports, Task, Vzor,
} from './types';
import type { Dictionary } from './dictionary';
import type { TemplateSet } from './templates';
import { mulberry32 } from './rng';
import { applyEvents } from './progress';
import { advancePortions } from './portions';
import {
  clampLevel, effectiveLevel, getLevelState, recordLevelResult, revealNext, supportsFor, type LevelChange,
} from './hints';
import { newUnitLimit, repeatOffset } from './scheduler';
import { parseUnitKey, unitKey } from './cases';
import { MASTERED_BOX } from './srs';
import {
  buildReviewQueue, generateTask, sentenceLevelFields, type ForcedSpec, type GenContext, type GenMemo, type HistoryEntry, type SessionConfig,
} from './generators';
import {
  describeTask, evalCaseStep, evalClassify, evalForm, evalReverse, evalSentence, evalTable, evalVzorStep, expectedText,
  type EvalContext, type EvalResult, type Feedback, type StepResult,
} from './evaluate';

export type { SessionConfig } from './generators';
export type { Feedback, StepResult } from './evaluate';

export interface SessionDeps {
  dict: Dictionary | null;
  templates: TemplateSet | null;
  settings: Settings;
  /** dayIndex of today (see dates.ts) */
  today: number;
}

export interface AnswerMeta {
  /** time from showing the task to the answer, ms */
  rtMs: number;
  /** current time ISO (progress.updatedAt) */
  nowIso: string;
}

export type SessionPhase = 'question' | 'feedback' | 'done';
export type EmptyReason = 'noDictionary' | 'noTemplates' | 'noTasks' | 'nothingDue';

export interface TaskRecord {
  seq: number;
  exercise: Task['exercise'];
  origin: Task['origin'];
  correct: boolean;
  status: Feedback['status'];
  prompt: string;
  yourAnswer: string;
  expected: string;
  rtMs: number;
  cell?: CellRef;
  layer?: Layer;
}

export interface SessionState {
  config: SessionConfig;
  rngState: number;
  phase: SessionPhase;
  /** main part or «Работа над ошибками» */
  part: 'main' | 'errors';
  emptyReason?: EmptyReason;
  /** number of tasks generated */
  seq: number;
  /** answered tasks in the main part (incl. in-session repeats) */
  mainAnswered: number;
  /** main part length; 0 = unlimited */
  length: number;
  task: Task | null;
  /** supports currently visible (task level + revealed by «Подсказка») */
  supports: Supports | null;
  revealed: SupportKey[];
  stepIndex: number;
  stepResults: StepResult[];
  /** last step result while a multi-step task is still in progress */
  stepFeedback: StepResult | null;
  feedback: Feedback | null;
  history: HistoryEntry[];
  repeats: { at: number; spec: ForcedSpec; unit: string }[];
  errorQueue: ForcedSpec[];
  memo: GenMemo;
  newUsed: number;
  progress: Progress;
  records: TaskRecord[];
  levelChanges: LevelChange[];
  /** level change to announce before the next task («Убираем подсказку: таблица») */
  banner: LevelChange | null;
  streak: number;
  bestStreak: number;
  /** box of each touched unit before the session ("layer#key" → box) */
  boxesBefore: Record<string, Box>;
}

// ---------------------------------------------------------------- creation

export function createSession(config: SessionConfig, progress: Progress, deps: SessionDeps, seed = config.seed ?? 1): SessionState {
  const length = config.length ?? deps.settings.sessionLength;
  let s: SessionState = {
    config,
    rngState: seed >>> 0,
    phase: 'question',
    part: 'main',
    seq: 0,
    mainAnswered: 0,
    length,
    task: null,
    supports: null,
    revealed: [],
    stepIndex: 0,
    stepResults: [],
    stepFeedback: null,
    feedback: null,
    history: [],
    repeats: [],
    errorQueue: [],
    memo: {},
    newUsed: 0,
    progress,
    records: [],
    levelChanges: [],
    banner: null,
    streak: 0,
    bestStreak: 0,
    boxesBefore: {},
  };
  const st = config.stage;
  if ((st === 3 || st === 4 || st === 5 || st === 6) && !deps.dict) return { ...s, phase: 'done', emptyReason: 'noDictionary' };
  if ((st === 5 || st === 6) && !deps.templates) return { ...s, phase: 'done', emptyReason: 'noTemplates' };
  if (st === 'review') {
    const q = buildReviewQueue(progress, deps.today, length > 0 ? length : 20);
    if (q.length === 0) return { ...s, phase: 'done', emptyReason: 'nothingDue' };
    s = { ...s, memo: { reviewQueue: q }, length: q.length };
  }
  const first = advance(s, deps);
  if (first.phase === 'done' && first.records.length === 0) return { ...first, emptyReason: first.emptyReason ?? 'noTasks' };
  return first;
}

// ---------------------------------------------------------------- task generation

function genCtx(s: SessionState, deps: SessionDeps, origin: Task['origin'], forced?: ForcedSpec): GenContext {
  return {
    config: s.config,
    progress: s.progress,
    settings: deps.settings,
    dict: deps.dict,
    templates: deps.templates,
    today: deps.today,
    history: s.history,
    seq: s.seq,
    memo: s.memo,
    newUsed: s.newUsed,
    newLimit: newUnitLimit(s.length, s.mainAnswered),
    origin,
    ...(forced ? { forced } : {}),
  };
}

function historyEntry(task: Task): HistoryEntry {
  const h: HistoryEntry = { seq: task.seq, exercise: task.exercise };
  switch (task.kind) {
    case 'classify':
      h.statKey = task.statKey;
      if (task.letter) h.letter = task.letter;
      if (task.lexeme) h.wordId = task.lexeme.id;
      if (task.exercise.startsWith('E0')) h.case = Number(task.correct[0]) as HistoryEntry['case'];
      if (task.pair) h.templateId = task.pair.id;
      break;
    case 'form':
      h.unit = `${task.layer}:${unitKey(task.cell.vzor, task.cell.case, task.cell.number)}`;
      Object.assign(h, { vzor: task.cell.vzor, case: task.cell.case, number: task.cell.number });
      if (task.layer === 'apply') h.wordId = task.lexeme.id;
      break;
    case 'sentence':
      h.unit = `apply:${unitKey(task.cell.vzor, task.cell.case, task.cell.number)}`;
      Object.assign(h, { vzor: task.cell.vzor, case: task.cell.case, number: task.cell.number, templateId: task.templateId });
      h.wordId = task.lexeme.id;
      break;
    case 'reverse':
      h.unit = `${task.layer}:${unitKey(task.source.vzor, task.source.case, task.source.number)}`;
      Object.assign(h, { vzor: task.source.vzor, case: task.source.case, number: task.source.number });
      if (task.layer === 'apply') h.wordId = task.lexeme.id;
      break;
    case 'table':
      h.vzor = task.lexeme.vzor;
      if (task.layer === 'apply') h.wordId = task.lexeme.id;
      break;
  }
  return h;
}

function withTask(s: SessionState, task: Task, memo: GenMemo | undefined, introducedNew: boolean | undefined): SessionState {
  const supports = 'supports' in task ? { ...task.supports } : null;
  return {
    ...s,
    phase: 'question',
    task,
    supports,
    revealed: [],
    stepIndex: 0,
    stepResults: [],
    stepFeedback: null,
    feedback: null,
    seq: s.seq + 1,
    memo: memo ?? s.memo,
    newUsed: s.newUsed + (introducedNew ? 1 : 0),
    history: [...s.history, historyEntry(task)],
  };
}

function tryGenerate(s: SessionState, deps: SessionDeps, origin: Task['origin'], forced?: ForcedSpec): SessionState | null {
  const r = mulberry32(s.rngState);
  const res = generateTask(genCtx(s, deps, origin, forced), r.next);
  if (!res) return null;
  return { ...withTask(s, res.task, res.memo, res.introducedNew), rngState: r.getState() };
}

/** Produce the next task (or finish). */
function advance(s: SessionState, deps: SessionDeps): SessionState {
  if (s.part === 'main') {
    const mainOpen = s.length === 0 || s.mainAnswered < s.length;
    if (mainOpen) {
      // in-session repeat that is due
      const dueIdx = s.repeats.findIndex((r) => r.at <= s.seq);
      if (dueIdx >= 0) {
        const rep = s.repeats[dueIdx];
        const rest = s.repeats.filter((_, i) => i !== dueIdx);
        const g = tryGenerate({ ...s, repeats: rest }, deps, 'repeat', rep.spec);
        if (g) return g;
        s = { ...s, repeats: rest };
      }
      const g = tryGenerate(s, deps, 'main');
      if (g) return g;
      // nothing new: pull a pending repeat early
      while (s.repeats.length) {
        const [rep, ...rest] = s.repeats;
        const g2 = tryGenerate({ ...s, repeats: rest }, deps, 'repeat', rep.spec);
        if (g2) return g2;
        s = { ...s, repeats: rest };
      }
    }
    if ((s.config.errorsRound ?? true) && s.errorQueue.length) s = { ...s, part: 'errors' };
    else return { ...s, phase: 'done', task: null, supports: null };
  }
  // errors round
  while (s.errorQueue.length) {
    const [spec, ...rest] = s.errorQueue;
    const g = tryGenerate({ ...s, errorQueue: rest }, deps, 'errors', spec);
    if (g) return g;
    s = { ...s, errorQueue: rest };
  }
  return { ...s, phase: 'done', task: null, supports: null };
}

// ---------------------------------------------------------------- public actions

export function next(s: SessionState, deps: SessionDeps): SessionState {
  if (s.phase !== 'feedback') return s;
  return advance({ ...s, banner: null }, deps);
}

/** Reveal the next hidden support; when nothing is left, give up (the answer is shown, counted as wrong). */
export function hint(s: SessionState, deps: SessionDeps, meta: AnswerMeta): SessionState {
  if (s.phase !== 'question' || !s.task || !s.supports) return s;
  const r = revealNext(s.supports);
  if (!r.gaveUp) return { ...s, supports: r.supports, revealed: [...s.revealed, ...r.revealed] };
  return finishTask(s, deps, meta, { kind: 'text', value: '' }, true);
}

/** Opening the reference during a task counts as using the «table» support (SPEC §6), unless the table is already visible. */
export function markTableUsed(s: SessionState): SessionState {
  if (s.phase !== 'question' || !s.task || !s.supports) return s;
  if (s.supports.table || s.revealed.includes('table')) return s;
  return { ...s, revealed: [...s.revealed, 'table'] };
}

/** Finish early. Goes to «Работа над ошибками» unless `skipErrors`, then to 'done'. */
export function finish(s: SessionState, deps: SessionDeps, opts: { skipErrors?: boolean } = {}): SessionState {
  if (s.phase === 'done') return s;
  if (opts.skipErrors || s.part === 'errors' || s.errorQueue.length === 0 || s.config.errorsRound === false) {
    return { ...s, phase: 'done', task: null, supports: null };
  }
  return advance({ ...s, part: 'errors', banner: null }, deps);
}

/** «Повторить ошибки» on the summary: run the errors left in the queue of a finished session. */
export function repeatErrors(s: SessionState, deps: SessionDeps): SessionState {
  if (s.phase !== 'done' || s.errorQueue.length === 0) return s;
  return advance({ ...s, part: 'errors', banner: null }, deps);
}

/** Manual level choice for the current task's scope ('auto' re-enables auto-adjustment). Applies from the next task. */
export function setLevel(s: SessionState, scope: string, level: Level | 'auto'): SessionState {
  const st = getLevelState(scope, s.progress);
  const ns = level === 'auto' ? { ...st, auto: true } : { level, auto: false, window: [] };
  return { ...s, progress: { ...s.progress, levels: { ...s.progress.levels, [scope]: ns } } };
}

export type LevelChoice = Level | 'auto' | 'exam';

/**
 * Hint level chosen in the session header (SPEC §6.5 «Ручной выбор»):
 * fixes the level of the current task's scope (or re-enables «Авто»), updates the session config
 * and — if the current task has not been touched yet (no answer step, no revealed hints) — applies it
 * to this task right away. 'exam' switches stage 6 to «Экзамен».
 */
export function setSessionLevel(s: SessionState, choice: LevelChoice): SessionState {
  const task = s.task;
  if (!task || (task.kind !== 'form' && task.kind !== 'sentence')) return s;
  const scope = task.scope;
  let config = { ...s.config };
  let progress = s.progress;
  if (choice === 'exam') {
    if (config.stage !== 6) return s;
    config.exam = true;
  } else {
    if (config.stage === 6) config = { ...config, exam: false };
    progress = setLevel(s, scope, choice).progress;
    if (typeof config.level === 'number' || choice === 'auto') config.level = choice === 'auto' ? 'auto' : choice;
  }
  let next: SessionState = { ...s, config, progress };
  const untouched = s.phase === 'question' && s.stepIndex === 0 && s.revealed.length === 0;
  if (!untouched) return next;
  const level =
    choice === 'exam' ? 6 : choice === 'auto' ? getLevelState(scope, progress).level : clampLevel(choice, scope);
  if (task.kind === 'form') {
    const t = { ...task, level, supports: supportsFor(level) };
    next = { ...next, task: t, supports: { ...t.supports } };
  } else {
    const lf = sentenceLevelFields(config.stage, !!config.exam, level, task.mode, task.numberFromContext, task.lexeme.gender);
    const t = { ...task, ...lf };
    if (!lf.vzorOptions) delete t.vzorOptions;
    if (!lf.exam) delete t.exam;
    next = { ...next, task: t, supports: { ...t.supports } };
  }
  return next;
}

export function answer(s: SessionState, input: AnswerInput, deps: SessionDeps, meta: AnswerMeta): SessionState {
  if (s.phase !== 'question' || !s.task) return s;
  const task = s.task;
  if (task.kind === 'sentence') {
    const step = task.steps[s.stepIndex];
    if (step === 'vzor' || step === 'case') {
      let res: StepResult;
      if (step === 'vzor') {
        if (input.kind !== 'vzor' && input.kind !== 'option') return s;
        res = evalVzorStep(task, input.value as Vzor, evalCtx(s, deps, meta, false));
      } else {
        if (input.kind !== 'case') return s;
        res = evalCaseStep(task, input);
      }
      const stepResults = [...s.stepResults, res];
      if (s.stepIndex + 1 < task.steps.length) {
        return { ...s, stepResults, stepIndex: s.stepIndex + 1, stepFeedback: res };
      }
      return finishTask({ ...s, stepResults }, deps, meta, null, false);
    }
  }
  return finishTask(s, deps, meta, input, false);
}

function evalCtx(s: SessionState, deps: SessionDeps, meta: AnswerMeta, gaveUp: boolean): EvalContext {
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

function finishTask(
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

  // ---- hint-level window
  let banner: LevelChange | null = null;
  const levelChanges = [...s.levelChanges];
  const scope = 'scope' in task ? task.scope : null;
  const autoLevel = s.config.level === undefined || s.config.level === 'auto';
  if (scope && (task.kind === 'form' || task.kind === 'sentence') && autoLevel) {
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

// ---------------------------------------------------------------- summary

export interface SessionSummary {
  answered: number;
  correct: number;
  accuracy: number;
  durationMs: number;
  bestStreak: number;
  advanced: number;
  regressed: number;
  newlyMastered: number;
  levelChanges: LevelChange[];
  mistakes: TaskRecord[];
  /** up to 3 cells with the most errors in this session */
  weakCells: { cell: CellRef; layer: Layer; errors: number }[];
  /** errors left untrained (session finished before/without the errors round) */
  pendingErrors: number;
}

export function summary(s: SessionState): SessionSummary {
  const answered = s.records.length;
  const correct = s.records.filter((r) => r.correct).length;
  let advanced = 0;
  let regressed = 0;
  let newlyMastered = 0;
  for (const [k, before] of Object.entries(s.boxesBefore)) {
    const [layer, key] = k.split('#') as [Layer, string];
    const after = s.progress.units[layer][key]?.box ?? 0;
    if (after > before) advanced++;
    if (after < before) regressed++;
    if (before < MASTERED_BOX && after >= MASTERED_BOX) newlyMastered++;
  }
  const errCount = new Map<string, { cell: CellRef; layer: Layer; errors: number }>();
  for (const r of s.records) {
    if (r.correct || !r.cell || !r.layer) continue;
    const k = `${r.layer}#${unitKey(r.cell.vzor, r.cell.case, r.cell.number)}`;
    const e = errCount.get(k) ?? { cell: r.cell, layer: r.layer, errors: 0 };
    e.errors++;
    errCount.set(k, e);
  }
  return {
    answered,
    correct,
    accuracy: answered ? correct / answered : 0,
    durationMs: s.records.reduce((t, r) => t + r.rtMs, 0),
    bestStreak: s.bestStreak,
    advanced,
    regressed,
    newlyMastered,
    levelChanges: s.levelChanges,
    mistakes: s.records.filter((r) => !r.correct),
    weakCells: [...errCount.values()].sort((a, b) => b.errors - a.errors).slice(0, 3),
    pendingErrors: s.phase === 'done' && s.part === 'main' ? s.errorQueue.length : 0,
  };
}

/** Progress of the session bar: answered / total (total = 0 for unlimited); in the errors round — progress over the errors. */
export function sessionProgress(s: SessionState): { done: number; total: number; part: 'main' | 'errors' } {
  if (s.part === 'errors') {
    const done = s.records.filter((r) => r.origin === 'errors').length;
    const current = s.phase === 'question' && s.task?.origin === 'errors' ? 1 : 0;
    return { done, total: done + s.errorQueue.length + current, part: 'errors' };
  }
  return { done: s.mainAnswered, total: s.length, part: s.part };
}

export type { AnswerEvent };
