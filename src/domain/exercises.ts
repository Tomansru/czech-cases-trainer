/**
 * Registry of exercises by stage (SPEC §7): which exercises a stage offers, how they are answered and which
 * hint levels the stage has. The setup screen, the stage page, the debug screen and the roadmap read it from here.
 * Titles: `ru.exercises[id]` (the exercise id is the i18n key).
 */
import type { ExerciseId, Level } from './types';
import { levelRange } from './hints';

export type StageId = 0 | 1 | 2 | 3 | 4 | 5 | 6;
export const STAGE_IDS: readonly StageId[] = [0, 1, 2, 3, 4, 5, 6];

/**
 * How the answer is given: a fixed `choice` / `input`; `auto` — choice while the cell is new, then input
 * (follows the session «Режим ответа»); `table` — the whole paradigm; `grid` — mark cells; `steps` — vzor → case → form.
 */
export type AnswerKind = 'choice' | 'input' | 'auto' | 'table' | 'grid' | 'steps';

export const EXERCISE_ANSWER: Record<ExerciseId, AnswerKind> = {
  'E0.1': 'choice', 'E0.2': 'choice',
  'E1.1': 'choice', 'E1.2': 'choice', 'E1.3': 'choice', 'E1.4': 'choice', 'E1.5': 'choice',
  'E2.2': 'choice', 'E2.3': 'input', 'E2.4': 'table', 'E2.5': 'grid',
  'E3.1': 'choice', 'E3.2': 'input', 'E3.3': 'table', 'E3.4': 'auto', 'E3.5': 'grid',
  'E4.1': 'auto',
  'E5.1': 'choice', 'E5.2': 'input', 'E5.3': 'choice', 'E5.4': 'auto',
  E6: 'steps',
};

interface StagePlan {
  /** exercises of the stage in display order; «Авто-смесь» mixes them */
  exercises: ExerciseId[];
  /** prefix of the hint-level scope (m2:<vzor>, m4:<type>, m5 …); null = the stage has no hint levels */
  levelScope: string | null;
  /** the stage has an «Экзамен» mode */
  exam: boolean;
}

export const STAGE_PLAN: Record<StageId, StagePlan> = {
  0: { exercises: ['E0.1', 'E0.2'], levelScope: null, exam: false },
  1: { exercises: ['E1.1', 'E1.2', 'E1.3', 'E1.4', 'E1.5'], levelScope: null, exam: false },
  2: { exercises: ['E2.2', 'E2.3', 'E2.4', 'E2.5'], levelScope: 'm2', exam: false },
  3: { exercises: ['E3.1', 'E3.2', 'E3.3', 'E3.4', 'E3.5'], levelScope: 'm3', exam: false },
  4: { exercises: ['E3.1', 'E3.2', 'E3.5', 'E4.1'], levelScope: 'm4', exam: false },
  5: { exercises: ['E5.1', 'E5.2', 'E5.3', 'E5.4'], levelScope: 'm5', exam: false },
  6: { exercises: ['E6'], levelScope: 'm6', exam: true },
};

/** Exercise choice of a session: one exercise, the stage mix, or the stage-6 exam. */
export type ExerciseChoice = ExerciseId | 'auto' | 'exam';

/** What the setup offers for a stage: «Авто-смесь», the exercises (when there are several) and «Экзамен». */
export function stageChoices(stage: StageId): ExerciseChoice[] {
  const p = STAGE_PLAN[stage];
  return ['auto', ...(p.exercises.length > 1 ? p.exercises : []), ...(p.exam ? (['exam'] as const) : [])];
}

/** Hint levels selectable for a stage (SPEC §6.3); empty when the stage has none. */
export function stageLevels(stage: StageId): Level[] {
  const scope = STAGE_PLAN[stage].levelScope;
  if (!scope) return [];
  const [lo, hi] = levelRange(scope);
  const out: Level[] = [];
  for (let l = lo; l <= hi; l++) out.push(l as Level);
  return out;
}

/** The stage mix alternates choice and input, so the session «Режим ответа» applies. */
export function stageHasAnswerMode(stage: StageId): boolean {
  const kinds = STAGE_PLAN[stage].exercises.map((e) => EXERCISE_ANSWER[e]);
  return kinds.includes('choice') && kinds.includes('input');
}
