/** Session results: the summary screen and the progress bar (SPEC §12.6). */
import type { CellRef, Layer } from './types';
import type { LevelChange } from './hints';
import { unitKey } from './cases';
import { MASTERED_BOX } from './srs';
import type { SessionState, TaskRecord } from './session';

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
