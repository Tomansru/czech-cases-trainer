/** Stage 0 — cases and questions (SPEC §7.0). Works without the dictionary. */
import type { CaseNo, CasePair, ClassifyTask, ExerciseId, Option } from '../types';
import type { Rng } from '../rng';
import { chance, pick, weightedPick } from '../rng';
import { simpleMastered } from '../mastery';
import { CASES, CASE_INFO } from '../cases';
import { CASE_PAIRS, pairStatKey, sameAsRussian } from '../data/stage0';
import type { GenContext, GenResult } from './context';

const caseOptions = (): Option[] => CASES.map((c) => ({ id: String(c), label: `${c}. pád`, hint: CASE_INFO[c].ruShort }));

function pickCase(ctx: GenContext, rng: Rng): CaseNo {
  const last = ctx.history[ctx.history.length - 1]?.case;
  const pool = CASES.filter((c) => c !== last);
  return pick(rng, pool);
}

export function genE01(ctx: GenContext, rng: Rng): GenResult {
  const c = pickCase(ctx, rng);
  const task: ClassifyTask = {
    kind: 'classify', seq: ctx.seq, exercise: 'E0.1', origin: ctx.origin,
    prompt: 'Какой падеж отвечает на эти вопросы?',
    subject: { text: CASE_INFO[c].questions },
    options: caseOptions(), correct: [String(c)],
    explain: `${CASE_INFO[c].questions} — ${CASE_INFO[c].label}${CASE_INFO[c].label.endsWith('.') ? '' : '.'}` + (c === 4 ? ' Не путайте с 2. pádem: koho? čeho?' : c === 2 ? ' Не путайте с 4. pádem: koho? co?' : ''),
    statKey: 'E0.1',
  };
  return { task };
}

/** The Czech sentence with the dictionary form in brackets: «Jdu k [lékař].» */
export function pairPrompt(p: CasePair): string {
  const atStart = p.cs.startsWith('{slot}');
  const lemma = atStart ? p.lemma[0].toLocaleUpperCase('cs') + p.lemma.slice(1) : p.lemma;
  return p.cs.replace('{slot}', `[${lemma}]`);
}

/**
 * E0.2 pick: no sentence twice until the list is exhausted, no case twice in a row,
 * traps about half of the time, sentences with past mistakes more often.
 */
export function pickPair(ctx: GenContext, rng: Rng): CasePair {
  const done = new Set(ctx.history.filter((h) => h.exercise === 'E0.2' && h.templateId).map((h) => h.templateId));
  const lastCase = ctx.history[ctx.history.length - 1]?.case;
  let pool = CASE_PAIRS.filter((p) => !done.has(p.id));
  if (pool.length === 0) pool = CASE_PAIRS;
  const otherCase = pool.filter((p) => p.case !== lastCase);
  if (otherCase.length) pool = otherCase;
  const wantTrap = chance(rng, 0.5);
  const side = pool.filter((p) => sameAsRussian(p) !== wantTrap);
  if (side.length) pool = side;
  return weightedPick(rng, pool, (p) => {
    const st = ctx.progress.simple[pairStatKey(p.id)];
    const err = st && st.seen ? (st.seen - st.correct) / st.seen : 0;
    return 1 + 2 * err;
  });
}

export function genE02(ctx: GenContext, rng: Rng): GenResult {
  const pair = pickPair(ctx, rng);
  const task: ClassifyTask = {
    kind: 'classify', seq: ctx.seq, exercise: 'E0.2', origin: ctx.origin,
    prompt: 'В каком падеже должно стоять слово в чешском предложении?',
    subject: { text: pairPrompt(pair) },
    options: caseOptions(), correct: [String(pair.case)],
    explain: pair.why,
    statKey: 'E0.2',
    pair,
  };
  return { task };
}

/** Auto mix: E0.1 and E0.2; until E0.1 is mastered it dominates (70/30), afterwards E0.2 does (40/60). */
export function generateStage0(ctx: GenContext, rng: Rng, exercise: ExerciseId | 'auto'): GenResult {
  const e01Share = simpleMastered(ctx.progress, 'E0.1') ? 0.4 : 0.7;
  const ex = exercise === 'auto' ? (chance(rng, e01Share) ? 'E0.1' : 'E0.2') : exercise;
  return ex === 'E0.2' ? genE02(ctx, rng) : genE01(ctx, rng);
}
