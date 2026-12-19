/** Stage 1 — consonants and choosing the vzor (SPEC §7.1). */
import type { ClassifyTask, ConsonantType, ExerciseId, Gender, Noun, Vzor } from '../types';
import type { Rng } from '../rng';
import { pick, weightedPick } from '../rng';
import {
  ALL_CONSONANTS, CONSONANT_LABEL, CONSONANT_MNEMONIC, consonantType, expectedVzor, explainVzorChoice, finalConsonant,
} from '../consonants';
import { VZORY_BY_GENDER } from '../cases';
import { toLexeme } from '../lexeme';
import type { Dictionary } from '../dictionary';
import { limitVocab, type GenContext, type GenResult } from './context';

const TYPE_OPTIONS = (['hard', 'soft', 'ambiguous'] as ConsonantType[]).map((t) => ({ id: t, label: CONSONANT_LABEL[t] }));

export const VZOR_PAIRS: { gender: Gender; pair: [Vzor, Vzor] }[] = [
  { gender: 'mi', pair: ['hrad', 'stroj'] },
  { gender: 'ma', pair: ['pán', 'muž'] },
  { gender: 'f', pair: ['píseň', 'kost'] },
];

function highlightLast(lemma: string): [number, number] {
  const fc = finalConsonant(lemma);
  const len = fc === 'ch' ? 2 : 1;
  return [lemma.length - len, lemma.length];
}

function genE11(ctx: GenContext, rng: Rng): GenResult {
  const last = ctx.history[ctx.history.length - 1]?.letter;
  const pool = ALL_CONSONANTS.filter((l) => l !== last);
  const letter = weightedPick(rng, pool, (l) => {
    const s = ctx.progress.letters[l];
    if (!s || s.seen === 0) return 1;
    return 1 + 2 * Math.round((5 * s.wrong) / s.seen);
  });
  const type = consonantType(letter)!;
  const task: ClassifyTask = {
    kind: 'classify', seq: ctx.seq, exercise: 'E1.1', origin: ctx.origin,
    subject: { text: letter },
    options: TYPE_OPTIONS, correct: [type],
    explain: CONSONANT_MNEMONIC[type],
    statKey: 'E1.1', letter,
  };
  return { task };
}

function usable(n: Noun): boolean {
  return !n.irregular && n.only !== 'pl';
}

/** The base form alone does not tell the vzor: píseň vs kost (F on a consonant), moře vs kuře (N on -e/-ě). */
function needsGenitive(n: Noun): boolean {
  if (n.gender === 'f') return finalConsonant(n.lemma) !== null;
  if (n.gender === 'n') return /[eě]$/.test(n.lemma.toLocaleLowerCase('cs'));
  return false;
}

/** Words the learner can solve by the rule: either the rule gives the vzor, or the genitive is shown. */
function solvable(n: Noun): boolean {
  if (!usable(n)) return false;
  if (needsGenitive(n)) return !!n.forms.sg[1]?.[0];
  return expectedVzor(n.gender, n.lemma) === n.vzor;
}

/** Fewer words than this would repeat too often, so the pool widens one tier at a time. */
const MIN_POOL = 12;

function vocabPool(ctx: GenContext, pool: Noun[]): Noun[] {
  const limited = limitVocab(ctx, pool);
  if (limited.length >= MIN_POOL) return limited;
  const upToTier2 = pool.filter((n) => n.tier <= 2);
  return upToTier2.length >= MIN_POOL ? upToTier2 : pool;
}

function genE12(ctx: GenContext, rng: Rng): GenResult | null {
  if (!ctx.dict) return null;
  const pool = vocabPool(ctx, ctx.dict.nouns.filter((n) => usable(n) && finalConsonant(n.lemma)));
  if (pool.length === 0) return null;
  const byType: Record<ConsonantType, Noun[]> = { hard: [], soft: [], ambiguous: [] };
  for (const n of pool) byType[consonantType(finalConsonant(n.lemma)!)!].push(n);
  const types = (['hard', 'soft', 'ambiguous'] as ConsonantType[]).filter((t) => byType[t].length);
  const share: Record<ConsonantType, number> = { hard: 0.4, soft: 0.35, ambiguous: 0.25 };
  const t = weightedPick(rng, types, (x) => share[x]);
  const used = new Set(ctx.history.map((h) => h.wordId));
  const fresh = byType[t].filter((n) => !used.has(n.id));
  const noun = pick(rng, fresh.length ? fresh : byType[t]);
  const letter = finalConsonant(noun.lemma)!;
  const task: ClassifyTask = {
    kind: 'classify', seq: ctx.seq, exercise: 'E1.2', origin: ctx.origin,
    subject: { text: noun.lemma, highlight: highlightLast(noun.lemma) },
    options: TYPE_OPTIONS, correct: [t],
    explain: `${noun.lemma}: ${letter} — ${CONSONANT_LABEL[t]}. ${CONSONANT_MNEMONIC[t]}`,
    statKey: 'E1.2', letter, lexeme: toLexeme(noun),
  };
  return { task };
}

function vzorTask(
  ctx: GenContext, exercise: ExerciseId, noun: Noun, options: Vzor[], statKey: string, showGenitive: boolean,
): ClassifyTask {
  const gen = noun.forms.sg[1]?.[0];
  return {
    kind: 'classify', seq: ctx.seq, exercise, origin: ctx.origin,
    subject: { text: noun.lemma, highlight: highlightLast(noun.lemma) },
    genitive: showGenitive && gen && needsGenitive(noun) ? gen : undefined,
    options: options.map((v) => ({ id: v, label: v })),
    correct: [noun.vzor],
    explain: explainVzorChoice(noun.lemma, noun.gender, noun.vzor, gen ? `${noun.lemma} → ${gen}` : undefined),
    statKey, lexeme: toLexeme(noun), vzorPick: true,
  };
}

function freshPick(ctx: GenContext, rng: Rng, pool: Noun[]): Noun {
  const used = new Set(ctx.history.map((h) => h.wordId));
  const fresh = pool.filter((n) => !used.has(n.id));
  return pick(rng, fresh.length ? fresh : pool);
}

function genE13(ctx: GenContext, rng: Rng): GenResult | null {
  if (!ctx.dict) return null;
  const dict = ctx.dict;
  const inPair = (n: Noun) => solvable(n) && finalConsonant(n.lemma) !== null;
  const pairs = VZOR_PAIRS.filter((p) => p.pair.every((v) => dict.byVzor[v].some(inPair)));
  if (!pairs.length) return null;
  const { pair } = pick(rng, pairs);
  const v = pick(rng, pair);
  const noun = freshPick(ctx, rng, vocabPool(ctx, dict.byVzor[v].filter(inPair)));
  return { task: vzorTask(ctx, 'E1.3', noun, pair, `E1.3:${pair.join('-')}`, true) };
}

function genE14(ctx: GenContext, rng: Rng): GenResult | null {
  if (!ctx.dict) return null;
  const dict = ctx.dict;
  const genders = (['ma', 'mi', 'f', 'n'] as Gender[]).filter((g) => VZORY_BY_GENDER[g].some((v) => dict.byVzor[v].some(solvable)));
  if (!genders.length) return null;
  const g = pick(rng, genders);
  const vz = VZORY_BY_GENDER[g].filter((v) => dict.byVzor[v].some(solvable));
  const v = pick(rng, vz);
  const noun = freshPick(ctx, rng, vocabPool(ctx, dict.byVzor[v].filter(solvable)));
  return { task: vzorTask(ctx, 'E1.4', noun, VZORY_BY_GENDER[g], 'E1.4', true) };
}

/** E1.5 pools: traps (naive rule fails) and ordinary words ending in the same letters. */
const trapCache = new WeakMap<Dictionary, { traps: Noun[]; ordinary: Noun[] }>();

/** E1.5 pools, computed once per dictionary (a full scan per task was O(tasks × words)). */
function trapPools(dict: Dictionary): { traps: Noun[]; ordinary: Noun[] } {
  let r = trapCache.get(dict);
  if (!r) {
    r = computeTrapPools(dict);
    trapCache.set(dict, r);
  }
  return r;
}

function computeTrapPools(dict: Dictionary): { traps: Noun[]; ordinary: Noun[] } {
  const inPair = (n: Noun) => VZOR_PAIRS.some((p) => p.gender === n.gender && p.pair.includes(n.vzor));
  const cands = dict.nouns.filter((n) => usable(n) && finalConsonant(n.lemma) && inPair(n));
  const traps = cands.filter((n) => expectedVzor(n.gender, n.lemma) !== n.vzor);
  // "ordinary" words end in the same letters as the traps of their own gender
  const key = (n: Noun) => `${n.gender}:${finalConsonant(n.lemma)}`;
  const letters = new Set(traps.map(key));
  const ordinary = cands.filter((n) => expectedVzor(n.gender, n.lemma) === n.vzor && letters.has(key(n)));
  return { traps, ordinary };
}

export function isE15Available(dict: Dictionary | null, minTraps = 20): boolean {
  return !!dict && trapPools(dict).traps.length >= minTraps;
}

function genE15(ctx: GenContext, rng: Rng): GenResult | null {
  if (!ctx.dict) return null;
  const min = ctx.config.minTraps ?? 20;
  const { traps, ordinary } = trapPools(ctx.dict);
  if (traps.length < min) return null;
  const pool = ordinary.length && rng() < 0.5 ? ordinary : traps;
  const noun = freshPick(ctx, rng, vocabPool(ctx, pool));
  const pair = VZOR_PAIRS.find((p) => p.gender === noun.gender)!.pair;
  return { task: vzorTask(ctx, 'E1.5', noun, pair, 'E1.5', false) };
}

export function generateStage1(ctx: GenContext, rng: Rng, exercise: ExerciseId | 'auto'): GenResult | null {
  if (exercise === 'auto') {
    const opts: ExerciseId[] = ctx.dict ? ['E1.1', 'E1.2', 'E1.3', 'E1.4'] : ['E1.1'];
    exercise = pick(rng, opts);
  }
  switch (exercise) {
    case 'E1.1':
      return genE11(ctx, rng);
    case 'E1.2':
      return genE12(ctx, rng);
    case 'E1.3':
      return genE13(ctx, rng);
    case 'E1.4':
      return genE14(ctx, rng);
    case 'E1.5':
      return genE15(ctx, rng);
    default:
      return null;
  }
}
