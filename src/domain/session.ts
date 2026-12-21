/**
 * Exercise session as a pure state machine (SPEC §7, §10).
 *
 *   let s = createSession(config, progress, deps);       // phase 'question' (or 'memorise' / 'done' + emptyReason)
 *   s = memorised(s);                                     // stage 2: «Запомните» card → 'question'
 *   s = answer(s, input, deps, { rtMs, nowIso });        // → 'feedback' (or next step of a multi-step task)
 *   s = hint(s);                                          // reveal next support / give up
 *   s = next(s, deps);                                    // → next 'question' or 'done'
 *   summary(s);                                          // sessionSummary.ts
 *
 * All functions return a NEW state; the state is plain JSON (can be saved to localStorage).
 * `state.progress` is the updated progress — persist it after every answer.
 */
import type { AnswerInput, Box, CaseNumber, CellRef, Layer, Level, Progress, Settings, SupportKey, Supports, Task, Vzor } from './types';
import type { Dictionary } from './dictionary';
import type { TemplateSet } from './templates';
import { mulberry32 } from './rng';
import { clampLevel, getLevelState, revealNext, supportsFor, type LevelChange } from './hints';
import { newUnitLimit } from './scheduler';
import { numbersFor, unitKey } from './cases';
import { memoriseCells } from './portions';
import {
  buildReviewQueue, generateTask, sentenceLevelFields, SESSION_DEFAULTS, type ForcedSpec, type GenContext, type GenMemo, type HistoryEntry, type SessionConfig,
} from './generators';
import { evalCaseStep, evalVzorStep, type Feedback, type StepResult } from './evaluate';
import { evalCtx, finishTask } from './sessionFinish';

export type { SessionConfig } from './generators';
export { SESSION_DEFAULTS } from './generators';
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

/** 'memorise' — stage 2: the «Запомните» card is shown before the task (not graded, no record) */
type SessionPhase = 'memorise' | 'question' | 'feedback' | 'done';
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

/** «Запомните» card: cells of the pattern word shown before the first task of a new portion (SPEC §7.2). */
export interface MemoriseCard {
  vzor: Vzor;
  cells: CaseNumber[];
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
  /** the card of the 'memorise' phase; null in other phases */
  memorise: MemoriseCard | null;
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
  const length = config.length ?? SESSION_DEFAULTS.length;
  let s: SessionState = {
    config,
    rngState: seed >>> 0,
    phase: 'question',
    part: 'main',
    seq: 0,
    mainAnswered: 0,
    length,
    task: null,
    memorise: null,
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

/** Stage 2: the card to show before this task — the portions it touches in which no cell has been answered yet. */
function memoriseCard(s: SessionState): MemoriseCard | null {
  const t = s.task;
  if (s.config.stage !== 2 || !t || !('layer' in t) || t.layer !== 'pattern') return null;
  const targets = t.kind === 'form' ? [t.cell] : t.kind === 'reverse' ? [t.source] : t.cells.map((c) => c.cell);
  const numbers = numbersFor(s.config.number ?? SESSION_DEFAULTS.number);
  const cells = memoriseCells(s.progress, t.lexeme.vzor, targets, numbers, s.config.usePortions ?? true);
  return cells ? { vzor: t.lexeme.vzor, cells } : null;
}

/** Produce the next task (or finish); a task on a new stage-2 portion starts with the «Запомните» card. */
function advance(s: SessionState, deps: SessionDeps): SessionState {
  const r = nextTask(s, deps);
  const card = r.phase === 'question' ? memoriseCard(r) : null;
  return card ? { ...r, phase: 'memorise', memorise: card } : { ...r, memorise: null };
}

function nextTask(s: SessionState, deps: SessionDeps): SessionState {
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

/** «Запомнил» on the «Запомните» card: the task itself is shown (not graded, progress untouched). */
export function memorised(s: SessionState): SessionState {
  if (s.phase !== 'memorise') return s;
  return { ...s, phase: 'question', memorise: null };
}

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
    return { ...s, phase: 'done', task: null, memorise: null, supports: null };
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
