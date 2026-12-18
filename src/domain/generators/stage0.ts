/** Stage 0 — cases and questions (SPEC §7.0). Works without the dictionary. */
import type { CaseNo, ClassifyTask, ExerciseId, Option } from '../types';
import type { Rng } from '../rng';
import { pick, shuffle } from '../rng';
import { CASES, CASE_INFO } from '../cases';
import { STAGE0_PHRASES } from '../data/stage0';
import type { GenContext, GenResult } from './context';

const caseOptions = (): Option[] => CASES.map((c) => ({ id: String(c), label: `${c}. pád`, hint: CASE_INFO[c].ruShort }));

function pickCase(ctx: GenContext, rng: Rng): CaseNo {
  const last = ctx.history[ctx.history.length - 1]?.case;
  const pool = CASES.filter((c) => c !== last);
  return pick(rng, pool);
}

export function genE01(ctx: GenContext, rng: Rng): GenResult {
  const c = pickCase(ctx, rng);
  const others = shuffle(rng, CASES.filter((x) => x !== c)).slice(0, 3);
  const options = shuffle(rng, [c, ...others]).map((x) => ({ id: String(x), label: CASE_INFO[x].ru }));
  const task: ClassifyTask = {
    kind: 'classify', seq: ctx.seq, exercise: 'E0.1', origin: ctx.origin,
    prompt: `${c}. pád — какой это падеж по-русски?`,
    subject: { text: `${c}. pád`, lang: 'cs' },
    options, correct: [String(c)],
    explain: `${c}. pád (${CASE_INFO[c].cs}) — ${CASE_INFO[c].ru}; вопросы: ${CASE_INFO[c].questions}.`,
    statKey: 'E0.1',
  };
  return { task };
}

export function genE02(ctx: GenContext, rng: Rng): GenResult {
  const c = pickCase(ctx, rng);
  const task: ClassifyTask = {
    kind: 'classify', seq: ctx.seq, exercise: 'E0.2', origin: ctx.origin,
    prompt: 'Какой падеж отвечает на эти вопросы?',
    subject: { text: CASE_INFO[c].questions, lang: 'cs' },
    options: caseOptions(), correct: [String(c)],
    explain: `${CASE_INFO[c].questions} — ${CASE_INFO[c].label}${CASE_INFO[c].label.endsWith('.') ? '' : '.'}` + (c === 4 ? ' Не путайте с 2. pádem: koho? čeho?' : c === 2 ? ' Не путайте с 4. pádem: koho? co?' : ''),
    statKey: 'E0.2',
  };
  return { task };
}

export function genE03(ctx: GenContext, rng: Rng): GenResult {
  const lastStat = ctx.history[ctx.history.length - 1]?.case;
  const pool = STAGE0_PHRASES.filter((p) => p.case !== lastStat);
  const ph = pick(rng, pool);
  const start = ph.ru.indexOf('**');
  const end = ph.ru.indexOf('**', start + 2) - 2;
  const text = ph.ru.replace(/\*\*/g, '');
  const task: ClassifyTask = {
    kind: 'classify', seq: ctx.seq, exercise: 'E0.3', origin: ctx.origin,
    prompt: 'Какой падеж будет у выделенного слова по-чешски?',
    subject: { text, highlight: [start, end], lang: 'ru' },
    options: caseOptions(), correct: [String(ph.case)],
    explain: `${ph.cs} — ${CASE_INFO[ph.case].label}${CASE_INFO[ph.case].label.endsWith('.') ? '' : '.'}${ph.trap ? ' ' + ph.trap : ''}`,
    statKey: 'E0.3',
  };
  return { task };
}

export function generateStage0(ctx: GenContext, rng: Rng, exercise: ExerciseId | 'auto'): GenResult {
  const ex = exercise === 'auto' ? pick(rng, ['E0.1', 'E0.2', 'E0.3'] as const) : exercise;
  const r = ex === 'E0.1' ? genE01(ctx, rng) : ex === 'E0.2' ? genE02(ctx, rng) : genE03(ctx, rng);
  return r;
}
