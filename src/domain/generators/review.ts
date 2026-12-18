/** «Повторение на сегодня» (SPEC §7.7). */
import type { Layer, Progress } from '../types';
import type { Rng } from '../rng';
import { chance } from '../rng';
import { parseUnitKey } from '../cases';
import { isDue, priority } from '../srs';
import { patternParadigm } from '../lexeme';
import { makeFormTask, generateApply } from './forms';
import { sentenceForCell } from './sentences';
import type { GenContext, GenResult } from './context';

/** Queue entries "layer#vzor|case|number", highest priority first. */
export function buildReviewQueue(p: Progress, today: number, limit = 20): string[] {
  const all: { id: string; pr: number; ema: number; due: boolean }[] = [];
  for (const layer of ['pattern', 'apply'] as Layer[]) {
    for (const [key, u] of Object.entries(p.units[layer])) {
      if (u.seen === 0) continue;
      all.push({ id: `${layer}#${key}`, pr: priority(u, today), ema: u.ema, due: isDue(u, today) });
    }
  }
  const due = all.filter((x) => x.due).sort((a, b) => b.pr - a.pr);
  const out = due.slice(0, limit).map((x) => x.id);
  if (out.length < limit && out.length > 0) {
    const rest = all.filter((x) => !x.due).sort((a, b) => a.ema - b.ema);
    for (const x of rest) {
      if (out.length >= limit) break;
      out.push(x.id);
    }
  }
  return out;
}

export function stage5Started(p: Progress): boolean {
  return Object.values(p.units.recog).reduce((s, u) => s + u.seen, 0) >= 20;
}

export function generateReview(ctx: GenContext, rng: Rng): GenResult | null {
  const queue = ctx.memo.reviewQueue ?? [];
  for (let i = 0; i < queue.length; i++) {
    const [layer, key] = queue[i].split('#') as ['pattern' | 'apply', string];
    const cell = parseUnitKey(key);
    const memo = { ...ctx.memo, reviewQueue: queue.slice(i + 1) };
    if (layer === 'pattern') {
      return { task: makeFormTask(ctx, rng, patternParadigm(cell.vzor), 'pattern', cell, 'E2.3', 'input'), memo };
    }
    if (ctx.templates && stage5Started(ctx.progress) && chance(rng, 0.5)) {
      const r = sentenceForCell(ctx, rng, cell, 'E5.2', undefined, 'input');
      if (r) return { ...r, memo };
    }
    const r = generateApply({ ...ctx, forced: { kind: 'cell', layer: 'apply', exercise: 'E3.2', cell } }, rng, 'E3.2');
    if (r && r.task.kind === 'form') return { task: { ...r.task, mode: 'input', options: undefined, exercise: 'E3.2' }, memo };
  }
  return null;
}
