/** Shared types and helpers for task generators. */
import type {
  CaseNo, CellRef, ExerciseId, Gender, Layer, Level, Noun, NumberKey, Progress, Settings, Supports, Task, Vzor,
} from '../types';
import type { Dictionary } from '../dictionary';
import type { TemplateSet } from '../templates';
import { CASES, VZORY, numbersFor, unitKey } from '../cases';
import { clampLevel, getLevelState, supportsFor } from '../hints';
import { isInterestingCell } from '../rules';
import { pickWord, type WordContext } from '../scheduler';
import type { Rng } from '../rng';
import { chance } from '../rng';
import { fitsTier, maxTierFor, type VocabSize } from '../vocab';

export type StageId = 0 | 1 | 2 | 3 | 4 | 5 | 6;

export interface SessionConfig {
  stage: StageId | 'review';
  /** exercise to run; 'auto' (default) = the stage mix */
  exercise?: ExerciseId | 'auto';
  /** stages 2–4: patterns to train (default: all patterns of `genders`, or all) */
  vzory?: Vzor[];
  /** stage 3/4: type filter (Ma/Mi/F/N); stage 4 scope is m4:<gender> when exactly one is given */
  genders?: Gender[];
  number?: 'sg' | 'pl' | 'both';
  cases?: CaseNo[];
  answerMode?: 'auto' | 'input' | 'choice';
  /** 'auto' (default) = level from progress with auto-adjustment; a number fixes it */
  level?: 'auto' | Level;
  /** tasks in the main part; 0 = unlimited (default: settings.sessionLength) */
  length?: number;
  /** 0 = all words (default: settings.maxRank; ignored — treated as 0 — when `vocab` is set) */
  maxRank?: number;
  /** vocabulary size by `Noun.tier` (see vocab.ts); when set, the global settings.maxRank is not applied */
  vocab?: VocabSize;
  includeIrregular?: boolean;
  /** stages 5–6 */
  triggers?: 'all' | 'prep' | 'verb' | 'quantity' | 'contrast';
  templateLevel?: 1 | 2 | 3;
  /** stage 2: learn the table in portions (default true) */
  usePortions?: boolean;
  /** stage 6: «Экзамен» (only the form step) */
  exam?: boolean;
  /** restrict to these cells (heatmap click, «Потренировать») */
  cells?: CellRef[];
  /** restrict to these words (hard words / starred) */
  wordIds?: string[];
  /** stage 1 E1.5: minimum number of trap words for the exercise to be available (default 20) */
  minTraps?: number;
  /** «Работа над ошибками» at the end (default true) */
  errorsRound?: boolean;
  seed?: number;
}

export interface HistoryEntry {
  seq: number;
  exercise: ExerciseId;
  /** "layer:key" of the main unit, if any */
  unit?: string;
  vzor?: Vzor;
  case?: CaseNo;
  number?: NumberKey;
  wordId?: string;
  /** sentence template id (stages 5–6) or stage-0 pair id (E0.2) */
  templateId?: string;
  statKey?: string;
  letter?: string;
  correct?: boolean;
}

/** A task that must be regenerated for a given unit/cell (in-session repeat, errors round). */
export type ForcedSpec =
  | { kind: 'cell'; layer: 'pattern' | 'apply'; exercise: ExerciseId; cell: CellRef; wordId?: string; templateId?: string; sentence?: boolean }
  | { kind: 'clone'; task: Task };

export interface GenMemo {
  /** E3.4 series */
  series?: { cell: CellRef; left: number };
  /** E4.1 / E5.4: second task of a pair */
  pendingPair?: { cell: CellRef; templateId?: string; wordId?: string; exercise: ExerciseId };
  /** review queue: "layer|vzor|case|number" */
  reviewQueue?: string[];
}

export interface GenContext {
  config: SessionConfig;
  progress: Progress;
  settings: Settings;
  dict: Dictionary | null;
  templates: TemplateSet | null;
  today: number;
  history: readonly HistoryEntry[];
  seq: number;
  memo: GenMemo;
  newUsed: number;
  newLimit: number;
  origin: Task['origin'];
  forced?: ForcedSpec;
}

export interface GenResult {
  task: Task;
  memo?: GenMemo;
  /** whether a new unit (box 0) was introduced */
  introducedNew?: boolean;
}

// ---------------------------------------------------------------- helpers

export function cfgNumbers(ctx: GenContext): NumberKey[] {
  return numbersFor(ctx.config.number ?? ctx.settings.numberMode);
}

export function cfgCases(ctx: GenContext): CaseNo[] {
  return ctx.config.cases && ctx.config.cases.length ? ctx.config.cases : [...CASES];
}

export function cfgVzory(ctx: GenContext): Vzor[] {
  if (ctx.config.vzory && ctx.config.vzory.length) return ctx.config.vzory;
  if (ctx.config.genders && ctx.config.genders.length) {
    return VZORY.filter((v) => ctx.config.genders!.some((g) => vzorGender(v) === g));
  }
  return [...VZORY];
}

const VZOR_GENDER: Record<Vzor, Gender> = {
  pán: 'ma', muž: 'ma', předseda: 'ma', soudce: 'ma', hrad: 'mi', stroj: 'mi',
  žena: 'f', růže: 'f', píseň: 'f', kost: 'f', město: 'n', moře: 'n', kuře: 'n', stavení: 'n',
};

export function vzorGender(v: Vzor): Gender {
  return VZOR_GENDER[v];
}

export function cfgMaxRank(ctx: GenContext): number {
  return ctx.config.maxRank ?? (ctx.config.vocab ? 0 : ctx.settings.maxRank);
}

/** Highest allowed vocabulary tier (0 = no limit). */
export function cfgMaxTier(ctx: GenContext): number {
  return maxTierFor(ctx.config.vocab);
}

/** Apply the rank and tier limits; if nothing is left, the limits are relaxed (DECISIONS §15). */
export function limitVocab<T extends Pick<Noun, 'rank' | 'tier'>>(ctx: GenContext, pool: T[]): T[] {
  const maxRank = cfgMaxRank(ctx);
  const maxTier = cfgMaxTier(ctx);
  if (!maxRank && !maxTier) return pool;
  const limited = pool.filter((w) => (!maxRank || w.rank <= maxRank) && fitsTier(w, maxTier));
  return limited.length ? limited : pool;
}

export function cfgIncludeIrregular(ctx: GenContext): boolean {
  return ctx.config.includeIrregular ?? ctx.settings.includeIrregular;
}

export function cfgAnswerMode(ctx: GenContext): 'auto' | 'input' | 'choice' {
  return ctx.config.answerMode ?? ctx.settings.answerMode;
}

export function cellAllowed(ctx: GenContext, cell: CellRef): boolean {
  if (!ctx.config.cells || ctx.config.cells.length === 0) return true;
  return ctx.config.cells.some((c) => c.vzor === cell.vzor && c.case === cell.case && c.number === cell.number);
}

/** Unit keys (vzor|case|number) for the given patterns honoring number/case/cell filters. */
export function cellUnitKeys(ctx: GenContext, vzory: Vzor[]): string[] {
  const out: string[] = [];
  for (const v of vzory)
    for (const n of cfgNumbers(ctx))
      for (const c of cfgCases(ctx)) if (cellAllowed(ctx, { vzor: v, case: c, number: n })) out.push(unitKey(v, c, n));
  return out;
}

export function levelFor(ctx: GenContext, scope: string): Level {
  if (typeof ctx.config.level === 'number') return clampLevel(ctx.config.level, scope);
  return getLevelState(scope, ctx.progress).level;
}

export function supportsAt(level: Level): Supports {
  return supportsFor(level);
}

/** «Авто»: choice while the unit's box < 2, then input. */
export function answerModeFor(ctx: GenContext, layer: Layer, key: string): 'input' | 'choice' {
  const m = cfgAnswerMode(ctx);
  if (m !== 'auto') return m;
  return (ctx.progress.units[layer][key]?.box ?? 0) < 2 ? 'choice' : 'input';
}

export function recentUnits(ctx: GenContext): string[] {
  return ctx.history.map((h) => h.unit ?? '');
}

export function usedWords(ctx: GenContext): Set<string> {
  return new Set(ctx.history.map((h) => h.wordId).filter((x): x is string => !!x));
}

export function wordCtx(ctx: GenContext): WordContext {
  return { progress: ctx.progress, usedInSession: usedWords(ctx) };
}

export interface WordPoolOptions {
  /** prefer words with an interesting form in the cell with probability p */
  interestingP?: number;
  /** reduce alternating (alt) words while the scope is at its lowest level */
  damping?: boolean;
}

/**
 * Words of a vzor usable for a cell: non-empty cell, irregular filter, rank filter
 * (relaxed if the pool would be empty), wordIds filter.
 */
export function wordPool(ctx: GenContext, vzor: Vzor, c: CaseNo, n: NumberKey): Noun[] {
  if (!ctx.dict) return [];
  const irr = cfgIncludeIrregular(ctx);
  const ids = ctx.config.wordIds && ctx.config.wordIds.length ? new Set(ctx.config.wordIds) : null;
  const base = ctx.dict.byVzor[vzor].filter(
    (w) => (w.forms[n][c - 1]?.length ?? 0) > 0 && (irr || !w.irregular) && (!ids || ids.has(w.id)),
  );
  return limitVocab(ctx, base);
}

/** Choose a word for a cell (SPEC §7.3 steps 2–3), or null if none. */
export function chooseWord(
  ctx: GenContext,
  rng: Rng,
  cell: CellRef,
  opts: WordPoolOptions = {},
): Noun | null {
  let pool = wordPool(ctx, cell.vzor, cell.case, cell.number);
  if (pool.length === 0) return null;
  if (opts.interestingP && chance(rng, opts.interestingP)) {
    const interesting = pool.filter((w) => isInterestingCell(w, cell.case, cell.number));
    if (interesting.length) pool = interesting;
  }
  const extra = (w: Noun) => {
    let x = 1;
    // plural of abstract / material nouns is formally present but rarely natural
    if (cell.number === 'pl' && (w.tags.includes('abstract') || w.tags.includes('material'))) x *= 0.15;
    if (opts.damping && w.alt) x *= 0.3;
    return x;
  };
  return pickWord(rng, pool, wordCtx(ctx), extra);
}
