/** Stages 5–6: sentences from templates and three-step case recognition (SPEC §7.5, §7.6). */
import type { CellRef, ExerciseId, Level, Noun, SentenceTask, StepKind, Template, Vzor } from '../types';
import type { Rng } from '../rng';
import { chance, weightedPick } from '../rng';
import { VZORY, VZORY_BY_GENDER, cellKey, parseCellKey, unitKey } from '../cases';
import { contrastExample, renderTemplate, slotCandidates, templatesFor, nounFitsSlot } from '../templates';
import { buildChoices } from '../distractors';
import { toLexeme } from '../lexeme';
import { priority } from '../srs';
import { pickUnit, wordWeight } from '../scheduler';
import { expectedVzor } from '../consonants';
import {
  answerModeFor, cfgCases, cfgIncludeIrregular, cfgMaxRank, cfgMaxTier, cfgNumbers, levelFor, supportsAt, wordCtx,
  type GenContext, type GenMemo, type GenResult,
} from './context';

export function sentenceScope(ctx: GenContext): 'm5' | 'm6' {
  return ctx.config.stage === 6 ? 'm6' : 'm5';
}

export function triggerStatKey(t: Template): string {
  return `${t.trigger.kind}:${t.trigger.key}`;
}

function triggerAllowed(ctx: GenContext, t: Template): boolean {
  switch (ctx.config.triggers ?? 'all') {
    case 'all':
      return true;
    case 'prep':
      return t.trigger.kind === 'prep';
    case 'verb':
      return t.trigger.kind === 'verb';
    case 'quantity':
      return t.trigger.kind === 'numeral' || t.trigger.kind === 'quantity';
    case 'contrast':
      return !!t.contrast;
  }
}

function templateAllowed(ctx: GenContext, t: Template, level: Level): boolean {
  if (!triggerAllowed(ctx, t)) return false;
  const maxLvl = ctx.config.templateLevel ?? 3;
  if (t.level > maxLvl) return false;
  if (ctx.config.stage === 6 && t.level === 3 && level < 6) return false;
  return true;
}

function filterOpts(ctx: GenContext) {
  return { maxRank: cfgMaxRank(ctx), maxTier: cfgMaxTier(ctx), includeIrregular: cfgIncludeIrregular(ctx) };
}

function candidatesFor(ctx: GenContext, t: Template, vzor?: Vzor): Noun[] {
  if (!ctx.dict) return [];
  const ids = ctx.config.wordIds && ctx.config.wordIds.length ? new Set(ctx.config.wordIds) : null;
  const filter = (n: Noun) => (!vzor || n.vzor === vzor) && (!ids || ids.has(n.id));
  let c = slotCandidates(t, ctx.dict, filterOpts(ctx)).filter(filter);
  if (c.length === 0 && (cfgMaxRank(ctx) || cfgMaxTier(ctx)))
    c = slotCandidates(t, ctx.dict, { ...filterOpts(ctx), maxRank: 0, maxTier: 0 }).filter(filter);
  return c;
}

function templateWeight(ctx: GenContext, t: Template): number {
  const st = ctx.progress.triggers[triggerStatKey(t)];
  const err = st && st.seen ? st.wrong / st.seen : 0;
  const used = ctx.history.some((h) => h.templateId === t.id);
  return (t.weight ?? 1) * (1 + 2 * err) * (used ? 0.2 : 1);
}

/** Stage 6: traps (naive rule fails) or nouns of weak vzorPick patterns. */
function trapFilter(ctx: GenContext, pool: Noun[]): Noun[] {
  const weak = [...VZORY]
    .sort((a, b) => priority(ctx.progress.units.vzorPick[b], ctx.today) - priority(ctx.progress.units.vzorPick[a], ctx.today))
    .slice(0, 3);
  return pool.filter((n) => expectedVzor(n.gender, n.lemma) !== n.vzor || weak.includes(n.vzor));
}

function chooseNoun(ctx: GenContext, rng: Rng, t: Template, pool: Noun[], excludeWord?: string): Noun | null {
  let p = excludeWord ? pool.filter((n) => n.id !== excludeWord) : pool;
  if (p.length === 0) p = pool;
  if (p.length === 0) return null;
  if (ctx.config.stage === 6 && chance(rng, 0.35)) {
    const traps = trapFilter(ctx, p);
    if (traps.length) p = traps;
  }
  const wc = wordCtx(ctx);
  return weightedPick(rng, p, (n) => {
    let w = wordWeight(n, wc) * priority(ctx.progress.units.apply[unitKey(n.vzor, t.case, t.number)], ctx.today);
    if (t.number === 'pl' && (n.tags.includes('abstract') || n.tags.includes('material'))) w *= 0.15;
    return w;
  });
}

function stepsFor(stage: GenContext['config']['stage'], exam: boolean, level: Level, mode: SentenceTask['mode']): StepKind[] {
  if (stage !== 6) return mode === 'caseOnly' ? ['case'] : ['form'];
  if (exam) return ['form'];
  return level <= 4 ? ['vzor', 'form'] : ['vzor', 'case', 'form'];
}

/** Level-dependent fields of a sentence task (also used to re-apply a level chosen manually mid-task). */
export function sentenceLevelFields(
  stage: GenContext['config']['stage'],
  exam: boolean,
  level: Level,
  mode: SentenceTask['mode'],
  numberFromContext: boolean,
  gender: SentenceTask['lexeme']['gender'],
): Pick<SentenceTask, 'steps' | 'supports' | 'showNumber' | 'askNumber' | 'level' | 'vzorOptions' | 'exam'> {
  const steps = stepsFor(stage, exam, level, mode);
  const supports = supportsAt(level);
  if (mode === 'caseOnly' || steps.includes('case')) supports.caseName = false;
  if (steps.includes('vzor')) supports.vzor = false;
  const showNumber = !(numberFromContext && level === 6);
  return {
    steps,
    supports,
    showNumber,
    askNumber: steps.includes('case') && numberFromContext && !showNumber,
    level,
    vzorOptions: steps.includes('vzor') ? (level >= 6 ? [...VZORY] : VZORY_BY_GENDER[gender]) : undefined,
    exam: stage === 6 && exam ? true : undefined,
  };
}

export function buildSentenceTask(
  ctx: GenContext,
  rng: Rng,
  t: Template,
  noun: Noun,
  exercise: ExerciseId,
  wantMode?: SentenceTask['mode'],
): SentenceTask {
  const set = ctx.templates!;
  const scope = sentenceScope(ctx);
  const level = levelFor(ctx, scope);
  const r = renderTemplate(t, noun, set);
  const cell: CellRef = { vzor: noun.vzor, case: t.case, number: t.number };
  let mode: SentenceTask['mode'] =
    ctx.config.stage === 6 ? 'input' : (wantMode ?? answerModeFor(ctx, 'apply', unitKey(noun.vzor, t.case, t.number)));
  let options: string[] | undefined;
  if (mode === 'choice') {
    const o = buildChoices(noun, t.case, t.number, rng);
    if (o) options = o;
    else mode = 'input';
  }
  const numberFromContext = !!t.numberFromContext;
  const lf = sentenceLevelFields(ctx.config.stage, !!ctx.config.exam, level, mode, numberFromContext, noun.gender);
  const { steps, supports, showNumber, askNumber } = lf;
  const ce = contrastExample(t, noun, set);
  const ex: ExerciseId =
    ctx.config.stage === 6 ? 'E6' : exercise === 'E5.4' ? 'E5.4' : mode === 'caseOnly' ? 'E5.3' : mode === 'choice' ? 'E5.1' : 'E5.2';
  return {
    kind: 'sentence',
    seq: ctx.seq,
    exercise: ex,
    origin: ctx.origin,
    templateId: t.id,
    parts: r.parts,
    ru: r.ru,
    why: t.why,
    ...(t.ruTrap ? { ruTrap: t.ruTrap } : {}),
    ...(ce ? { contrastExample: ce.text } : {}),
    triggerKey: triggerStatKey(t),
    triggerKind: t.trigger.kind,
    lexeme: toLexeme(noun),
    cell,
    answers: r.answers,
    mode,
    ...(options ? { options } : {}),
    steps,
    ...(lf.vzorOptions ? { vzorOptions: lf.vzorOptions } : {}),
    numberFromContext,
    showNumber,
    askNumber,
    level,
    supports,
    scope,
    before: r.before,
    ...(lf.exam ? { exam: true } : {}),
  };
}

/** Sentence for a given cell (in-session repeat, errors round, review). */
export function sentenceForCell(
  ctx: GenContext,
  rng: Rng,
  cell: CellRef,
  exercise: ExerciseId,
  excludeWord?: string,
  wantMode?: SentenceTask['mode'],
): GenResult | null {
  if (!ctx.templates || !ctx.dict) return null;
  const level = levelFor(ctx, sentenceScope(ctx));
  const ts = templatesFor(ctx.templates, cell.case, cell.number).filter((t) => templateAllowed(ctx, t, level));
  let pool = ts.slice();
  while (pool.length) {
    const t = weightedPick(rng, pool, (x) => templateWeight(ctx, x));
    const cands = candidatesFor(ctx, t, cell.vzor);
    const noun = chooseNoun(ctx, rng, t, cands, excludeWord);
    if (noun) return { task: buildSentenceTask(ctx, rng, t, noun, exercise, wantMode) };
    pool = pool.filter((x) => x !== t);
  }
  return null;
}

export function recogKeys(ctx: GenContext): string[] {
  if (!ctx.templates) return [];
  const level = levelFor(ctx, sentenceScope(ctx));
  const out: string[] = [];
  for (const n of cfgNumbers(ctx))
    for (const c of cfgCases(ctx)) {
      if (templatesFor(ctx.templates, c, n).some((t) => templateAllowed(ctx, t, level))) out.push(cellKey(c, n));
    }
  return out;
}

export function generateSentence(ctx: GenContext, rng: Rng, exercise: ExerciseId | 'auto'): GenResult | null {
  if (!ctx.templates || !ctx.dict) return null;
  const f = ctx.forced;
  if (f && f.kind === 'cell') {
    return sentenceForCell(ctx, rng, f.cell, f.exercise, f.wordId);
  }
  const memo: GenMemo = { ...ctx.memo };
  if (memo.pendingPair && memo.pendingPair.exercise === 'E5.4' && memo.pendingPair.templateId) {
    const pp = memo.pendingPair;
    delete memo.pendingPair;
    const t = ctx.templates.byId.get(pp.templateId!);
    const noun = pp.wordId ? ctx.dict.byId.get(pp.wordId) : undefined;
    if (t && noun && nounFitsSlot(t, noun)) return { task: buildSentenceTask(ctx, rng, t, noun, 'E5.4', 'input'), memo };
  }

  const level = levelFor(ctx, sentenceScope(ctx));
  let ex: ExerciseId | 'auto' = exercise;
  if (ctx.config.stage === 5 && ex === 'auto') {
    const r = rng();
    ex = r < 0.1 ? 'E5.3' : r < 0.2 ? 'E5.4' : 'auto';
  }

  if (ex === 'E5.4') {
    const groups = [...ctx.templates.byContrast.values()].filter((g) => g.length >= 2);
    for (let attempt = 0; attempt < 10 && groups.length; attempt++) {
      const g = groups[Math.floor(rng() * groups.length)].filter((t) => templateAllowed(ctx, t, level));
      if (g.length < 2) continue;
      const t1 = g[Math.floor(rng() * g.length)];
      const t2s = g.filter((x) => x.case !== t1.case);
      if (!t2s.length) continue;
      const t2 = t2s[Math.floor(rng() * t2s.length)];
      const cands = candidatesFor(ctx, t1).filter((n) => nounFitsSlot(t2, n));
      const noun = chooseNoun(ctx, rng, t1, cands);
      if (!noun) continue;
      memo.pendingPair = {
        cell: { vzor: noun.vzor, case: t2.case, number: t2.number },
        templateId: t2.id,
        wordId: noun.id,
        exercise: 'E5.4',
      };
      return { task: buildSentenceTask(ctx, rng, t1, noun, 'E5.4', 'input'), memo };
    }
    ex = 'auto';
  }

  const wantMode: SentenceTask['mode'] | undefined =
    ex === 'E5.1' ? 'choice' : ex === 'E5.2' ? 'input' : ex === 'E5.3' ? 'caseOnly' : undefined;

  let keys = recogKeys(ctx);
  for (let attempt = 0; attempt < 14 && keys.length; attempt++) {
    const key = pickUnit(rng, keys, ctx.progress.units.recog, {
      today: ctx.today,
      recent: [],
      newUsed: 0,
      newLimit: Infinity,
    });
    if (!key) break;
    const { case: c, number: n } = parseCellKey(key);
    let ts = templatesFor(ctx.templates, c, n).filter((t) => templateAllowed(ctx, t, level));
    for (let i = 0; i < 10 && ts.length; i++) {
      const t = weightedPick(rng, ts, (x) => templateWeight(ctx, x));
      const noun = chooseNoun(ctx, rng, t, candidatesFor(ctx, t));
      if (noun) {
        const task = buildSentenceTask(ctx, rng, t, noun, ex === 'auto' ? 'E5.2' : ex, wantMode);
        return { task, memo, introducedNew: (ctx.progress.units.apply[unitKey(noun.vzor, c, n)]?.box ?? 0) === 0 };
      }
      ts = ts.filter((x) => x !== t);
    }
    keys = keys.filter((k) => k !== key);
  }
  return null;
}
