/** Task generation entry point: dispatch by stage / exercise. */
import type { Task } from '../types';
import type { Rng } from '../rng';
import { generateStage0 } from './stage0';
import { generateStage1 } from './stage1';
import { generateApply, generateStage2 } from './forms';
import { generateSentence } from './sentences';
import { generateReview } from './review';
import type { GenContext, GenResult } from './context';

export * from './context';
export { buildReviewQueue, stage5Started } from './review';
export { isE15Available, trapPools, VZOR_PAIRS } from './stage1';
export { stage2Keys } from './forms';
export { sentenceLevelFields } from './sentences';

function cloneTask(task: Task, ctx: GenContext): Task {
  return { ...structuredClone(task), seq: ctx.seq, origin: ctx.origin };
}

export function generateTask(ctx: GenContext, rng: Rng): GenResult | null {
  const ex = ctx.config.exercise ?? 'auto';
  if (ctx.forced?.kind === 'clone') return { task: cloneTask(ctx.forced.task, ctx) };
  if (ctx.forced?.kind === 'cell' && ctx.forced.sentence) return generateSentence(ctx, rng, ctx.forced.exercise);
  if (ctx.forced?.kind === 'cell') {
    return ctx.forced.layer === 'pattern' ? generateStage2(ctx, rng, ex) : generateApply(ctx, rng, ex);
  }
  switch (ctx.config.stage) {
    case 0:
      return generateStage0(ctx, rng, ex);
    case 1:
      return generateStage1(ctx, rng, ex);
    case 2:
      return generateStage2(ctx, rng, ex);
    case 3:
    case 4:
      return generateApply(ctx, rng, ex);
    case 5:
    case 6:
      return generateSentence(ctx, rng, ex);
    case 'review':
      return generateReview(ctx, rng);
  }
}
