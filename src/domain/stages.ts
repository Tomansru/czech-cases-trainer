/**
 * Roadmap aggregates (SPEC §12.2): per-stage mastery 0..1, status and the recommended stage.
 * The exact «освоено» criteria of SPEC §7 need answer histories that the progress model does not keep
 * (accuracy of the last N answers per pattern/level); the shares below are approximations built only
 * from what Progress stores — see docs/DECISIONS.md («Дорожная карта»).
 */
import type { Gender, Progress, Vzor } from './types';
import { CASES, GENDERS, NUMBERS, VZORY, VZORY_BY_GENDER, cellKey } from './cases';
import { vzorMastery, vzorUnitKeys } from './mastery';
import { levelRange } from './hints';
import { VZOR_PAIRS } from './generators/stage1';
import { STAGE_IDS, STAGE_PLAN, type StageId } from './exercises';

type StageStatus = 'new' | 'progress' | 'done';

export interface StageInfo {
  id: StageId;
  /** 0..1 */
  mastery: number;
  started: boolean;
  status: StageStatus;
}

const clamp01 = (x: number) => Math.max(0, Math.min(1, x));
const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Simple exercise: correct answers among the last 20, scaled so that `target` (18 by default) = mastered. */
function simpleShare(p: Progress, key: string, target = 18): number {
  const s = p.simple[key];
  if (!s) return 0;
  return clamp01(s.recent.filter(Boolean).length / target);
}

/** Telling Czech cases from Russian ones (E0.2) is hard before the cases are learned: mastered at 14 of the last 20. */
const E02_TARGET = 14;

function levelShare(p: Progress, scope: string): number {
  const st = p.levels[scope];
  // a level fixed by hand says nothing about mastery: only auto-reached levels count
  if (!st || !st.auto) return 0;
  const [lo, hi] = levelRange(scope);
  return clamp01((st.level - lo) / (hi - lo));
}

function boxShare(p: Progress, layer: 'apply' | 'recog' | 'vzorPick', keys: string[], minBox: number): number {
  return keys.filter((k) => (p.units[layer][k]?.box ?? 0) >= minBox).length / keys.length;
}

/** Stage-1 exercises with one simple stat each (E1.3 has one per pattern pair, the E1.5 traps do not count). */
const STAGE1_KEYS = ['E1.1', 'E1.2', 'E1.4'] as const;
const stage1PairKeys = () => VZOR_PAIRS.map((x) => `E1.3:${x.pair.join('-')}`);

function genderApplyKeys(g: Gender): string[] {
  return VZORY_BY_GENDER[g].flatMap((v) => vzorUnitKeys(v));
}

/** Stage 3, one pattern: ≥ 12 of its 14 apply cells in box ≥ 3. */
export function stage3VzorMastery(p: Progress, v: Vzor): number {
  return clamp01(boxShare(p, 'apply', vzorUnitKeys(v), 3) * (14 / 12));
}

/** Stage 4, cell part for a set of types: apply cells in box ≥ 2. */
export function stage4CellShare(p: Progress, genders: Gender[]): number {
  return boxShare(p, 'apply', genders.flatMap(genderApplyKeys), 2);
}

export function stageMastery(p: Progress, stage: StageId): number {
  switch (stage) {
    case 0:
      return mean(STAGE_PLAN[0].exercises.map((k) => simpleShare(p, k, k === 'E0.2' ? E02_TARGET : undefined)));
    case 1: {
      const e13 = mean(stage1PairKeys().map((k) => simpleShare(p, k)));
      return mean([...STAGE1_KEYS.map((k) => simpleShare(p, k)), e13]);
    }
    case 2:
      return mean(VZORY.map((v) => vzorMastery(p, 'pattern', v)));
    case 3:
      return mean(VZORY.map((v) => stage3VzorMastery(p, v)));
    case 4:
      // per type: half — cells in box ≥ 2, half — hint level of m4:<type> (L2 → L4)
      return mean(GENDERS.map((g) => 0.5 * stage4CellShare(p, [g]) + 0.5 * levelShare(p, `m4:${g}`)));
    case 5: {
      const keys = NUMBERS.flatMap((n) => CASES.map((c) => cellKey(c, n)));
      return 0.5 * boxShare(p, 'recog', keys, 4) + 0.5 * levelShare(p, 'm5');
    }
    case 6:
      return 0.5 * boxShare(p, 'vzorPick', [...VZORY], 4) + 0.5 * levelShare(p, 'm6');
  }
}

function stageStarted(p: Progress, stage: StageId): boolean {
  const any = (keys: string[], layer: 'pattern' | 'apply' | 'recog' | 'vzorPick') => keys.some((k) => (p.units[layer][k]?.seen ?? 0) > 0);
  switch (stage) {
    case 0:
      return STAGE_PLAN[0].exercises.some((k) => (p.simple[k]?.seen ?? 0) > 0);
    case 1:
      return [...STAGE1_KEYS, 'E1.5', ...stage1PairKeys()].some((k) => (p.simple[k]?.seen ?? 0) > 0);
    case 2:
      return Object.keys(p.units.pattern).length > 0;
    case 3:
      return Object.keys(p.levels).some((k) => k.startsWith('m3:')) || any(Object.keys(p.units.apply), 'apply');
    case 4:
      return Object.keys(p.levels).some((k) => k.startsWith('m4:'));
    case 5:
      return 'm5' in p.levels || Object.keys(p.units.recog).length > 0;
    case 6:
      return 'm6' in p.levels;
  }
}

export function stageInfo(p: Progress, stage: StageId): StageInfo {
  const mastery = stageMastery(p, stage);
  const started = stageStarted(p, stage) || mastery > 0;
  return { id: stage, mastery, started, status: mastery >= 0.999 ? 'done' : started ? 'progress' : 'new' };
}

export function allStages(p: Progress): StageInfo[] {
  return STAGE_IDS.map((s) => stageInfo(p, s));
}

/**
 * First stage that is not mastered; a stage at ≥ 70 % counts as «enough to move on»
 * when the next stage has not been started yet (SPEC §12.2).
 */
export function recommendedStage(stages: StageInfo[]): StageId {
  for (let i = 0; i < stages.length; i++) {
    const s = stages[i];
    if (s.status === 'done') continue;
    const nextStage = stages[i + 1];
    if (s.mastery >= 0.7 && nextStage && !nextStage.started) return nextStage.id;
    return s.id;
  }
  return 6;
}

