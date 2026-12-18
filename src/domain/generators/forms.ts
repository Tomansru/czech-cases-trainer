/** Stages 2–4: cell, table and reverse tasks on pattern words and dictionary nouns (SPEC §7.2–7.4). */
import type {
  CaseNo, CellRef, ExerciseId, FormTask, Gender, Layer, Level, Noun, NumberKey, ReverseTask, TableTask, Vzor,
} from '../types';
import type { Rng } from '../rng';
import { chance, pick } from '../rng';
import { CASES, parseUnitKey, unitKey } from '../cases';
import { buildChoices } from '../distractors';
import { cellsWithForm, patternParadigm, toLexeme, type Paradigm } from '../lexeme';
import { stage2Cells } from '../portions';
import { pickUnit } from '../scheduler';
import { levelRange } from '../hints';
import { CONFUSABLE_PAIRS } from '../confusables';
import {
  answerModeFor, cellAllowed, cellUnitKeys, cfgCases, cfgNumbers, cfgVzory, chooseWord, levelFor, recentUnits,
  supportsAt, vzorGender, type GenContext, type GenResult, type GenMemo,
} from './context';

// ---------------------------------------------------------------- shared

export function scopeFor(ctx: GenContext, layer: 'pattern' | 'apply', vzor: Vzor): string {
  if (layer === 'pattern') return `m2:${vzor}`;
  if (ctx.config.stage === 4) {
    const g = ctx.config.genders;
    return g && g.length === 1 ? `m4:${g[0]}` : 'm4:all';
  }
  return `m3:${vzor}`;
}

export function makeFormTask(
  ctx: GenContext,
  rng: Rng,
  p: Paradigm,
  layer: 'pattern' | 'apply',
  cell: CellRef,
  exercise: ExerciseId,
  forceMode?: 'input' | 'choice',
): FormTask {
  const scope = scopeFor(ctx, layer, cell.vzor);
  const level = levelFor(ctx, scope);
  const key = unitKey(cell.vzor, cell.case, cell.number);
  let mode: 'input' | 'choice' = forceMode ?? answerModeFor(ctx, layer, key);
  let options: string[] | undefined;
  if (mode === 'choice') {
    const o = buildChoices(p, cell.case, cell.number, rng);
    if (o) options = o;
    else mode = 'input';
  }
  const ex: ExerciseId =
    layer === 'pattern' ? (mode === 'choice' ? 'E2.2' : 'E2.3') : exercise === 'E4.1' || exercise === 'E3.4' ? exercise : mode === 'choice' ? 'E3.1' : 'E3.2';
  return {
    kind: 'form',
    seq: ctx.seq,
    exercise: ex,
    origin: ctx.origin,
    layer,
    lexeme: toLexeme(p),
    cell,
    answers: p.forms[cell.number][cell.case - 1],
    mode,
    ...(options ? { options } : {}),
    level,
    supports: supportsAt(level),
    scope,
  };
}

function isNew(ctx: GenContext, layer: Layer, key: string): boolean {
  return (ctx.progress.units[layer][key]?.box ?? 0) === 0;
}

function reverseTask(ctx: GenContext, p: Paradigm, layer: 'pattern' | 'apply', cell: CellRef, numbers: NumberKey[]): ReverseTask {
  const form = p.forms[cell.number][cell.case - 1][0];
  return {
    kind: 'reverse',
    seq: ctx.seq,
    exercise: layer === 'pattern' ? 'E2.5' : 'E3.5',
    origin: ctx.origin,
    layer,
    lexeme: toLexeme(p),
    form,
    correctCells: cellsWithForm(p, form, numbers),
    numbers,
    source: cell,
    scope: scopeFor(ctx, layer, cell.vzor),
  };
}

function tableTask(ctx: GenContext, p: Paradigm, layer: 'pattern' | 'apply', cells: { case: CaseNo; number: NumberKey }[]): TableTask {
  return {
    kind: 'table',
    seq: ctx.seq,
    exercise: layer === 'pattern' ? 'E2.4' : 'E3.3',
    origin: ctx.origin,
    layer,
    lexeme: toLexeme(p),
    cells: cells
      .filter((c) => p.forms[c.number][c.case - 1].length > 0)
      .map((c) => ({ cell: { vzor: p.vzor, case: c.case, number: c.number }, answers: p.forms[c.number][c.case - 1] })),
    scope: scopeFor(ctx, layer, p.vzor),
  };
}

// ---------------------------------------------------------------- stage 2 (pattern layer)

export function stage2Keys(ctx: GenContext): string[] {
  const numbers = cfgNumbers(ctx);
  const cases = cfgCases(ctx);
  const usePortions = ctx.config.usePortions ?? true;
  const out: string[] = [];
  for (const v of cfgVzory(ctx))
    for (const c of stage2Cells(ctx.progress, v, numbers, usePortions))
      if (cases.includes(c.case) && cellAllowed(ctx, { vzor: v, ...c })) out.push(unitKey(v, c.case, c.number));
  return out;
}

export function generateStage2(ctx: GenContext, rng: Rng, exercise: ExerciseId | 'auto'): GenResult | null {
  const f = ctx.forced;
  if (f && f.kind === 'cell') {
    const p = patternParadigm(f.cell.vzor);
    return { task: makeFormTask(ctx, rng, p, 'pattern', f.cell, f.exercise) };
  }
  if (exercise === 'E2.4') {
    const v = pick(rng, cfgVzory(ctx));
    const numbers = cfgNumbers(ctx);
    const usePortions = ctx.config.usePortions ?? true;
    const cells = stage2Cells(ctx.progress, v, numbers, usePortions);
    return { task: tableTask(ctx, patternParadigm(v), 'pattern', cells) };
  }
  const keys = stage2Keys(ctx);
  const key = pickUnit(rng, keys, ctx.progress.units.pattern, {
    today: ctx.today,
    recent: recentUnits(ctx).map((u) => u.replace(/^pattern:/, '')),
    newUsed: ctx.newUsed,
    newLimit: ctx.newLimit,
  });
  if (!key) return null;
  const cell = parseUnitKey(key);
  const p = patternParadigm(cell.vzor);
  const ex = exercise === 'auto' ? (chance(rng, 0.15) ? 'E2.5' : 'E2.3') : exercise;
  const introducedNew = isNew(ctx, 'pattern', key);
  if (ex === 'E2.5') return { task: reverseTask(ctx, p, 'pattern', cell, cfgNumbers(ctx)), introducedNew };
  const forced = exercise === 'auto' ? undefined : ex === 'E2.2' ? 'choice' : ex === 'E2.3' ? 'input' : undefined;
  return { task: makeFormTask(ctx, rng, p, 'pattern', cell, ex, exercise === 'auto' ? undefined : forced), introducedNew };
}

// ---------------------------------------------------------------- stages 3–4 (apply layer)

/** Stage-4 interleaving constraints on candidate unit keys (SPEC §7.4). */
export function stage4Filter(ctx: GenContext, keys: string[]): string[] {
  const hist = ctx.history.filter((h) => h.vzor && h.case);
  const last = hist[hist.length - 1];
  const prev = hist[hist.length - 2];
  let out = keys.filter((k) => {
    const c = parseUnitKey(k);
    if (last && prev && last.vzor === c.vzor && prev.vzor === c.vzor) return false;
    if (last && last.case === c.case && last.number === c.number) return false;
    return true;
  });
  const window = hist.slice(-13);
  const distinct = new Set(window.map((h) => h.case));
  const slotsLeft = 14 - window.length;
  if (window.length >= 9 && distinct.size < 5 && 5 - distinct.size >= slotsLeft) {
    const fresh = out.filter((k) => !distinct.has(parseUnitKey(k).case));
    if (fresh.length) out = fresh;
  }
  return out.length ? out : keys;
}

function applyKeys(ctx: GenContext): string[] {
  return cellUnitKeys(ctx, cfgVzory(ctx));
}

function dampingFor(ctx: GenContext, scope: string): boolean {
  const lvl: Level = levelFor(ctx, scope);
  return lvl === levelRange(scope)[0];
}

/** Choose a unit of the apply layer and a word for it; retries cells without words. */
function chooseApplyCell(
  ctx: GenContext,
  rng: Rng,
  keys: string[],
  opts: { allowRepeat?: boolean; interestingP?: number },
): { cell: CellRef; noun: Noun; key: string } | null {
  let pool = keys.slice();
  for (let attempt = 0; attempt < 40 && pool.length; attempt++) {
    const key = pickUnit(rng, pool, ctx.progress.units.apply, {
      today: ctx.today,
      recent: recentUnits(ctx).map((u) => u.replace(/^apply:/, '')),
      newUsed: ctx.newUsed,
      newLimit: ctx.newLimit,
      allowRepeat: opts.allowRepeat,
    });
    if (!key) return null;
    const cell = parseUnitKey(key);
    const noun = chooseWord(ctx, rng, cell, {
      interestingP: opts.interestingP,
      damping: dampingFor(ctx, scopeFor(ctx, 'apply', cell.vzor)),
    });
    if (noun) return { cell, noun, key };
    pool = pool.filter((k) => k !== key);
  }
  return null;
}

function applyFormFor(ctx: GenContext, rng: Rng, cell: CellRef, exercise: ExerciseId, excludeWord?: string, interestingP = 0.3): GenResult | null {
  let noun = chooseWord(
    { ...ctx, history: excludeWord ? [...ctx.history, { seq: -1, exercise, wordId: excludeWord }] : ctx.history },
    rng,
    cell,
    { interestingP },
  );
  if (!noun) return null;
  if (excludeWord && noun.id === excludeWord) noun = chooseWord(ctx, rng, cell) ?? noun;
  return { task: makeFormTask(ctx, rng, noun, 'apply', cell, exercise) };
}

export function generateApply(ctx: GenContext, rng: Rng, exercise: ExerciseId | 'auto'): GenResult | null {
  const f = ctx.forced;
  if (f && f.kind === 'cell') return applyFormFor(ctx, rng, f.cell, f.exercise, f.wordId);
  if (!ctx.dict) return null;
  const stage4 = ctx.config.stage === 4;
  const memo: GenMemo = { ...ctx.memo };

  // second task of an E4.1 pair
  if (memo.pendingPair && memo.pendingPair.exercise === 'E4.1') {
    const pp = memo.pendingPair;
    delete memo.pendingPair;
    const r = applyFormFor(ctx, rng, pp.cell, 'E4.1');
    if (r) return { ...r, memo };
  }

  // E3.4 series: 8 words in the same cell
  if (exercise === 'E3.4' || (memo.series && memo.series.left > 0)) {
    let series = memo.series && memo.series.left > 0 ? memo.series : undefined;
    if (!series) {
      const c = chooseApplyCell(ctx, rng, applyKeys(ctx), {});
      if (!c) return null;
      series = { cell: c.cell, left: 8 };
    }
    const done = 8 - series.left;
    const interestingP = done >= 6 ? 1 : 0.3; // at least 2 interesting words per series
    const r = applyFormFor(ctx, rng, series.cell, 'E3.4', undefined, interestingP);
    if (!r) return null;
    memo.series = series.left - 1 > 0 ? { cell: series.cell, left: series.left - 1 } : undefined;
    return { ...r, memo };
  }

  let keys = applyKeys(ctx);
  if (stage4) keys = stage4Filter(ctx, keys);

  let ex: ExerciseId | 'auto' = exercise;
  if (ex === 'auto') {
    const r = rng();
    if (stage4) ex = r < 0.1 ? 'E4.1' : r < 0.2 ? 'E3.5' : 'auto';
    else ex = r < 0.15 ? 'E3.5' : r < 0.3 ? 'E3.4' : 'auto';
    if (ex === 'E3.4') return generateApply(ctx, rng, 'E3.4');
  }

  if (ex === 'E3.3') {
    const v = pick(rng, cfgVzory(ctx));
    const c = chooseApplyCell(ctx, rng, cellUnitKeys(ctx, [v]), {});
    if (!c) return null;
    const numbers = cfgNumbers(ctx).filter((n) => c.noun.forms[n].some((x) => x.length));
    const cells = numbers.flatMap((n) => CASES.map((cs) => ({ case: cs, number: n })));
    return { task: tableTask(ctx, c.noun, 'apply', cells) };
  }

  if (ex === 'E4.1') {
    const genders = new Set(cfgVzory(ctx).map(vzorGender));
    const pairs = CONFUSABLE_PAIRS.filter(
      (p) => (!p.genders || p.genders.some((g: Gender) => genders.has(g))) && cfgNumbers(ctx).includes(p.a.number) && cfgNumbers(ctx).includes(p.b.number),
    );
    if (pairs.length) {
      const pair = pick(rng, pairs);
      const vz = cfgVzory(ctx).filter((v) => !pair.genders || pair.genders.includes(vzorGender(v)));
      if (vz.length) {
        const v = pick(rng, vz);
        const cellA: CellRef = { vzor: v, ...pair.a };
        const cellB: CellRef = { vzor: v, ...pair.b };
        const r = applyFormFor(ctx, rng, cellA, 'E4.1');
        if (r) {
          memo.pendingPair = { cell: cellB, exercise: 'E4.1' };
          return { ...r, memo, introducedNew: isNew(ctx, 'apply', unitKey(v, pair.a.case, pair.a.number)) };
        }
      }
    }
    ex = 'auto';
  }

  const c = chooseApplyCell(ctx, rng, keys, { interestingP: 0.3 });
  if (!c) return null;
  const introducedNew = isNew(ctx, 'apply', c.key);
  if (ex === 'E3.5') return { task: reverseTask(ctx, c.noun, 'apply', c.cell, cfgNumbers(ctx)), introducedNew, memo };
  return { task: makeFormTask(ctx, rng, c.noun, 'apply', c.cell, ex === 'auto' ? 'E3.2' : ex, ex === 'E3.1' ? 'choice' : ex === 'E3.2' ? 'input' : undefined), introducedNew, memo };
}

