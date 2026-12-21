import { describe, expect, it } from 'vitest';
import { EXERCISE_ANSWER, STAGE_IDS, STAGE_PLAN, stageChoices, stageHasAnswerMode, stageLevels } from './exercises';

describe('exercise registry', () => {
  it('setup choices per stage', () => {
    expect(stageChoices(0)).toEqual(['auto', 'E0.1', 'E0.2']);
    expect(stageChoices(4)).toEqual(['auto', 'E3.1', 'E3.2', 'E3.5', 'E4.1']);
    expect(stageChoices(6)).toEqual(['auto', 'exam']);
  });

  it('hint levels and answer mode per stage', () => {
    expect(stageLevels(0)).toEqual([]);
    expect(stageLevels(2)).toEqual([]); // a single level, L3: nothing to choose
    expect(stageLevels(4)).toEqual([2, 3, 4]);
    expect(stageLevels(6)).toEqual([4, 5, 6]);
    expect(STAGE_IDS.filter(stageHasAnswerMode)).toEqual([2, 3, 4, 5]);
  });

  it('every exercise of a plan has an answer kind', () => {
    for (const s of STAGE_IDS) for (const e of STAGE_PLAN[s].exercises) expect(EXERCISE_ANSWER[e]).toBeDefined();
  });
});
