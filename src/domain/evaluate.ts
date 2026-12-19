/** Turning a user's answer into a verdict, feedback and statistics events. */
import type {
  AnswerEvent, AnswerInput, CaseNumber, ClassifyTask, FormTask, Level, Noun, ReverseTask, SentenceTask, Settings,
  StepKind, TableTask, Verdict, Vzor,
} from './types';
import { checkForm, isAccepted } from './check';
import { splitEnding, type Split } from './endings';
import { detectRules, rulesForFeedback, type RuleText } from './rules';
import { cheatSheetFor, type CheatSheet } from './cheatsheets';
import { russismsFor } from './russisms';
import { patternParadigm, type Paradigm } from './lexeme';
import { CASE_INFO, NUMBER_LABEL, cellKey, unitKey } from './cases';
import { explainVzorChoice } from './consonants';
import { triggerLabel } from './templates';
import { pairStatKey } from './data/stage0';
import type { Dictionary } from './dictionary';

export type Status = 'correct' | 'diacritics' | 'wrong';

export interface FormFeedback {
  verdict: Verdict;
  status: Status;
  input: string;
  expected: string[];
  expectedSplit: Split;
  /** «Верно. Основной вариант: pánovi; также возможно: pánu» */
  variantNote?: string;
  /** the typed form belongs to these cells */
  inputCells?: CaseNumber[];
  russism?: string;
  /** «как pán → pánovi» (apply layer) */
  pattern?: { vzor: Vzor; form: string; split: Split };
  rules: RuleText[];
  cheat?: CheatSheet;
}

export interface StepResult {
  step: StepKind;
  correct: boolean;
  chosen: string;
  expected: string;
  explain: string;
}

export interface ChainLink {
  label: string;
  value: string;
  correct: boolean | null;
}

export interface Feedback {
  seq: number;
  /** fully correct: all steps right, no hints, accepted */
  correct: boolean;
  status: Status;
  gaveUp: boolean;
  hinted: boolean;
  form?: FormFeedback;
  classify?: { chosen: string; correct: string[]; explain: string };
  table?: { cells: { key: string; input: string; expected: string[]; status: Status }[] };
  reverse?: { chosen: CaseNumber[]; missing: CaseNumber[]; extra: CaseNumber[] };
  sentence?: {
    full: string;
    why: string;
    ruTrap?: string;
    contrastExample?: string;
    chain: ChainLink[];
    wrongCaseNote?: string;
  };
  steps?: StepResult[];
}

export interface EvalResult {
  feedback: Feedback;
  events: AnswerEvent[];
  /** text summary for the session's mistake list */
  yourAnswer: string;
}

export interface EvalContext {
  settings: Settings;
  dict: Dictionary | null;
  rtMs: number;
  hinted: boolean;
  gaveUp: boolean;
  effectiveLevel: Level;
}

export function paradigmOf(lexeme: { id: string; vzor: Vzor }, dict: Dictionary | null): Paradigm {
  if (lexeme.id.startsWith('vzor:')) return patternParadigm(lexeme.vzor);
  const n: Noun | undefined = dict?.byId.get(lexeme.id);
  if (!n) return patternParadigm(lexeme.vzor);
  return n;
}

function statusOf(v: Verdict, forgive: boolean): Status {
  if (v.kind === 'correct') return 'correct';
  if (v.kind === 'diacritics') return forgive ? 'diacritics' : 'wrong';
  return 'wrong';
}

export function formFeedback(
  p: Paradigm,
  c: FormTask['cell'],
  answers: string[],
  input: string,
  verdict: Verdict,
  settings: Settings,
  layer: 'pattern' | 'apply',
): FormFeedback {
  const status = statusOf(verdict, settings.forgiveDiacritics);
  const wrong = status === 'wrong';
  const rules = rulesForFeedback(detectRules(p, c.case, c.number, { onError: wrong }));
  const fb: FormFeedback = {
    verdict,
    status,
    input,
    expected: answers,
    expectedSplit: splitEnding(answers[0] ?? '', p, c.case, c.number),
    rules,
  };
  if (verdict.kind === 'correct' && answers.length > 1) {
    const others = answers.filter((_, i) => i !== verdict.variantIndex);
    fb.variantNote =
      verdict.variantIndex === 0
        ? `Верно. Также возможно: ${others.join(', ')}`
        : `Верно. Основной вариант: ${answers[0]}` + (others.length > 1 ? `; также возможно: ${others.slice(1).join(', ')}` : '');
  }
  if (verdict.kind === 'wrong' && verdict.cells) fb.inputCells = verdict.cells;
  if (verdict.kind === 'wrong' && verdict.reason === 'russism') {
    fb.russism = russismsFor(p.vzor, c.case, c.number)[0]?.text;
  }
  if (layer === 'apply' || wrong) {
    const pp = patternParadigm(p.vzor);
    const pf = pp.forms[c.number][c.case - 1][0];
    fb.pattern = { vzor: p.vzor, form: pf, split: splitEnding(pf, pp, c.case, c.number) };
  }
  if (wrong) {
    const ch = cheatSheetFor(p.gender, c.case, c.number);
    if (ch) fb.cheat = ch;
  }
  return fb;
}

export function describeCell(c: CaseNumber): string {
  return `${c.case}. pád ${NUMBER_LABEL[c.number]} ч.`;
}

// ---------------------------------------------------------------- per task kind

export function evalClassify(task: ClassifyTask, input: AnswerInput, ctx: EvalContext): EvalResult {
  const chosen = input.kind === 'option' ? input.value : input.kind === 'vzor' ? input.value : input.kind === 'case' ? String(input.value) : '';
  const correct = task.correct.includes(chosen);
  const base = { hinted: false, diacriticSlip: false, mode: 'pick' as const, effectiveLevel: ctx.effectiveLevel, rtMs: ctx.rtMs };
  const events: AnswerEvent[] = [
    { ...base, layer: 'simple', key: task.statKey, correct, countsAsAnswer: true, ...(task.letter ? { letter: task.letter } : {}) },
  ];
  if (task.pair) events.push({ ...base, layer: 'simple', key: pairStatKey(task.pair.id), correct, countsAsAnswer: false });
  if (task.vzorPick && task.lexeme) {
    events.push({ ...base, layer: 'vzorPick', key: task.lexeme.vzor, correct, chosen, wordId: task.lexeme.id });
  }
  const label = task.options.find((o) => o.id === chosen)?.label ?? chosen;
  return {
    feedback: {
      seq: task.seq,
      correct,
      status: correct ? 'correct' : 'wrong',
      gaveUp: false,
      hinted: false,
      classify: { chosen, correct: task.correct, explain: task.explain },
    },
    events,
    yourAnswer: label,
  };
}

export function evalForm(task: FormTask, input: AnswerInput, ctx: EvalContext): EvalResult | null {
  const p = paradigmOf(task.lexeme, ctx.dict);
  let text = '';
  let verdict: Verdict;
  if (ctx.gaveUp) {
    verdict = { kind: 'wrong', reason: 'unknown' };
  } else if (input.kind === 'option') {
    text = input.value;
    verdict = checkForm(text, task.answers, { paradigm: p, case: task.cell.case, number: task.cell.number });
    if (verdict.kind === 'diacritics') verdict = { kind: 'wrong', reason: 'unknown' };
  } else if (input.kind === 'text') {
    text = input.value;
    verdict = checkForm(text, task.answers, { paradigm: p, case: task.cell.case, number: task.cell.number });
    if (verdict.kind === 'empty') return null;
  } else return null;
  const fb = formFeedback(p, task.cell, task.answers, text, verdict, ctx.settings, task.layer);
  const accepted = isAccepted(verdict, ctx.settings.forgiveDiacritics);
  const ev: AnswerEvent = {
    layer: task.layer,
    key: unitKey(task.cell.vzor, task.cell.case, task.cell.number),
    correct: accepted,
    hinted: ctx.hinted,
    diacriticSlip: verdict.kind === 'diacritics' && accepted,
    mode: task.mode,
    effectiveLevel: ctx.effectiveLevel,
    rtMs: ctx.rtMs,
    scope: task.scope,
    countsAsAnswer: true,
    ...(task.layer === 'apply' ? { wordId: task.lexeme.id } : {}),
  };
  return {
    feedback: {
      seq: task.seq,
      correct: accepted && !ctx.hinted && verdict.kind === 'correct',
      status: ctx.gaveUp ? 'wrong' : fb.status,
      gaveUp: ctx.gaveUp,
      hinted: ctx.hinted,
      form: fb,
    },
    events: [ev],
    yourAnswer: text,
  };
}

export function evalTable(task: TableTask, input: AnswerInput, ctx: EvalContext): EvalResult | null {
  if (input.kind !== 'table') return null;
  const p = paradigmOf(task.lexeme, ctx.dict);
  const cells: NonNullable<Feedback['table']>['cells'] = [];
  const events: AnswerEvent[] = [];
  let all = true;
  for (const { cell, answers } of task.cells) {
    const key = cellKey(cell.case, cell.number);
    const typed = input.values[key] ?? '';
    const v = checkForm(typed, answers, { paradigm: p, case: cell.case, number: cell.number });
    const verdict: Verdict = v.kind === 'empty' ? { kind: 'wrong', reason: 'unknown' } : v;
    const st = statusOf(verdict, ctx.settings.forgiveDiacritics);
    const ok = st !== 'wrong';
    if (st !== 'correct') all = false;
    cells.push({ key, input: typed, expected: answers, status: st });
    events.push({
      layer: task.layer,
      key: unitKey(cell.vzor, cell.case, cell.number),
      correct: ok,
      hinted: ctx.hinted,
      diacriticSlip: st === 'diacritics',
      mode: 'table',
      effectiveLevel: 3,
      rtMs: 0,
      scope: task.scope,
      ...(task.layer === 'apply' ? { wordId: task.lexeme.id } : {}),
    });
  }
  if (events[0]) {
    events[0].countsAsAnswer = true;
    events[0].rtMs = ctx.rtMs;
  }
  return {
    feedback: { seq: task.seq, correct: all, status: all ? 'correct' : 'wrong', gaveUp: false, hinted: ctx.hinted, table: { cells } },
    events,
    yourAnswer: cells.filter((c) => c.status === 'wrong').map((c) => `${c.key}: ${c.input || '∅'}`).join(', '),
  };
}

export function evalReverse(task: ReverseTask, input: AnswerInput, ctx: EvalContext): EvalResult | null {
  if (input.kind !== 'grid') return null;
  const k = (c: CaseNumber) => cellKey(c.case, c.number);
  const chosen = input.cells;
  const want = new Set(task.correctCells.map(k));
  const got = new Set(chosen.map(k));
  const missing = task.correctCells.filter((c) => !got.has(k(c)));
  const extra = chosen.filter((c) => !want.has(k(c)));
  const correct = missing.length === 0 && extra.length === 0;
  return {
    feedback: {
      seq: task.seq,
      correct,
      status: correct ? 'correct' : 'wrong',
      gaveUp: false,
      hinted: ctx.hinted,
      reverse: { chosen, missing, extra },
    },
    events: [
      {
        layer: task.layer,
        key: unitKey(task.source.vzor, task.source.case, task.source.number),
        correct,
        hinted: ctx.hinted,
        diacriticSlip: false,
        mode: 'grid',
        effectiveLevel: 3,
        rtMs: ctx.rtMs,
        scope: task.scope,
        countsAsAnswer: true,
        ...(task.layer === 'apply' ? { wordId: task.lexeme.id } : {}),
      },
    ],
    yourAnswer: chosen.map(describeCell).join(', ') || '—',
  };
}

// ---------------------------------------------------------------- sentence steps

export function evalVzorStep(task: SentenceTask, chosen: Vzor, ctx: EvalContext): StepResult {
  const noun = ctx.dict?.byId.get(task.lexeme.id);
  const gen = noun?.forms.sg[1]?.[0];
  return {
    step: 'vzor',
    correct: chosen === task.lexeme.vzor,
    chosen,
    expected: task.lexeme.vzor,
    explain: explainVzorChoice(task.lexeme.lemma, task.lexeme.gender, task.lexeme.vzor, gen ? `${task.lexeme.lemma} → ${gen}` : undefined),
  };
}

export function evalCaseStep(task: SentenceTask, input: { value: number; number?: string }): StepResult {
  const okCase = input.value === task.cell.case;
  const okNum = !task.askNumber || input.number === task.cell.number;
  return {
    step: 'case',
    correct: okCase && okNum,
    chosen: `${input.value}${task.askNumber ? '|' + (input.number ?? '?') : ''}`,
    expected: `${task.cell.case}${task.askNumber ? '|' + task.cell.number : ''}`,
    explain: task.why,
  };
}

/** Final evaluation of a sentence task after its last step. */
export function evalSentence(
  task: SentenceTask,
  steps: StepResult[],
  formInput: AnswerInput | null,
  ctx: EvalContext,
): EvalResult | null {
  const p = paradigmOf(task.lexeme, ctx.dict);
  const events: AnswerEvent[] = [];
  const base = { hinted: ctx.hinted, diacriticSlip: false, effectiveLevel: ctx.effectiveLevel, rtMs: ctx.rtMs, scope: task.scope };
  const recogKey = cellKey(task.cell.case, task.cell.number);
  const vzStep = steps.find((s) => s.step === 'vzor');
  const caseStep = steps.find((s) => s.step === 'case');
  if (vzStep) events.push({ ...base, rtMs: 0, layer: 'vzorPick', key: task.lexeme.vzor, correct: vzStep.correct, chosen: vzStep.chosen, mode: 'pick', wordId: task.lexeme.id });
  if (caseStep) events.push({ ...base, rtMs: 0, layer: 'recog', key: recogKey, correct: caseStep.correct, mode: 'pick', triggerKey: task.triggerKey });

  let form: FormFeedback | undefined;
  let yourAnswer: string;
  let formOk = true;
  let wrongCaseNote: string | undefined;
  if (task.steps.includes('form')) {
    let text = '';
    let verdict: Verdict;
    if (ctx.gaveUp) verdict = { kind: 'wrong', reason: 'unknown' };
    else if (formInput?.kind === 'text' || formInput?.kind === 'option') {
      text = formInput.value;
      verdict = checkForm(text, task.answers, { paradigm: p, case: task.cell.case, number: task.cell.number, before: task.before });
      if (verdict.kind === 'empty') return null;
      if (formInput.kind === 'option' && verdict.kind === 'diacritics') verdict = { kind: 'wrong', reason: 'unknown' };
    } else return null;
    yourAnswer = text;
    form = formFeedback(p, task.cell, task.answers, text, verdict, ctx.settings, 'apply');
    const accepted = isAccepted(verdict, ctx.settings.forgiveDiacritics);
    formOk = accepted;
    const earlierWrong = steps.some((s) => !s.correct);
    events.push({
      ...base,
      layer: 'apply',
      key: unitKey(task.cell.vzor, task.cell.case, task.cell.number),
      correct: accepted,
      hinted: ctx.hinted || earlierWrong,
      diacriticSlip: verdict.kind === 'diacritics' && accepted,
      mode: task.mode === 'choice' ? 'choice' : 'input',
      wordId: task.lexeme.id,
      countsAsAnswer: true,
    });
    if (verdict.kind === 'wrong' && verdict.cells?.length) {
      const otherCase = verdict.cells.find((c) => c.case !== task.cell.case);
      if (otherCase) {
        wrongCaseNote = `Вы поставили ${CASE_INFO[otherCase.case].label.split(' · ')[0]}, а здесь нужен ${task.cell.case}. pád.`;
      }
    }
    // stage 5, L5–L6: indirect case recognition
    if (!caseStep && task.level >= 5 && task.mode !== 'caseOnly' && !ctx.gaveUp) {
      if (accepted) events.push({ ...base, rtMs: 0, layer: 'recog', key: recogKey, correct: true, mode: 'input', triggerKey: task.triggerKey });
      else if (verdict.kind === 'wrong' && verdict.cells?.some((c) => c.case !== task.cell.case))
        events.push({ ...base, rtMs: 0, layer: 'recog', key: recogKey, correct: false, mode: 'input', triggerKey: task.triggerKey });
    }
  } else {
    // caseOnly (E5.3): the case step is the whole task
    if (events.length) events[events.length - 1].countsAsAnswer = true;
    if (events.length) events[events.length - 1].rtMs = ctx.rtMs;
    yourAnswer = caseStep ? `${caseStep.chosen}. pád` : '';
  }
  if (vzStep && !events.some((e) => e.countsAsAnswer)) events[0].countsAsAnswer = true;

  const allSteps = steps.every((s) => s.correct);
  const strictForm = !form || form.verdict.kind === 'correct';
  const correct = allSteps && formOk && strictForm && !ctx.hinted && !ctx.gaveUp;
  const full = task.parts.map((x) => x.text).join('');
  const chain: ChainLink[] = [];
  if (vzStep || task.steps.includes('vzor'))
    chain.push({ label: `${task.lexeme.lemma} →`, value: task.lexeme.vzor, correct: vzStep ? vzStep.correct : null });
  // the trigger as written in this sentence (the trigger key may name a whole group, e.g. «sklenice» for containers)
  const trgText = task.parts.filter((x) => x.trigger).map((x) => x.text).join('').replace(/\s+/g, ' ').trim();
  chain.push({ label: `${trgText || triggerLabel(task.triggerKey)} →`, value: `${task.cell.case}. pád`, correct: caseStep ? caseStep.correct : null });
  if (task.steps.includes('form')) chain.push({ label: 'форма →', value: task.answers[0], correct: formOk });
  const status: Status = !allSteps || !formOk ? 'wrong' : form?.status ?? 'correct';
  return {
    feedback: {
      seq: task.seq,
      correct,
      status: ctx.gaveUp ? 'wrong' : status,
      gaveUp: ctx.gaveUp,
      hinted: ctx.hinted,
      ...(form ? { form } : {}),
      sentence: {
        full,
        why: task.why,
        ...(task.ruTrap ? { ruTrap: task.ruTrap } : {}),
        ...(task.contrastExample ? { contrastExample: task.contrastExample } : {}),
        chain,
        ...(wrongCaseNote ? { wrongCaseNote } : {}),
      },
      steps,
    },
    events,
    yourAnswer,
  };
}

/** Short text describing a task, for the mistakes list. */
export function describeTask(task: import('./types').Task): string {
  switch (task.kind) {
    case 'classify':
      return task.subject ? `${task.subject.text} — ${task.prompt}` : task.prompt;
    case 'form':
      return `${task.lexeme.lemma} · ${task.cell.case}. pád · ${NUMBER_LABEL[task.cell.number]}`;
    case 'table':
      return `${task.lexeme.lemma} — таблица`;
    case 'reverse':
      return `${task.form} — какие падежи?`;
    case 'sentence':
      return task.parts.map((p) => (p.kind === 'slot' ? '___' : p.text)).join('') + ` (${task.lexeme.lemma})`;
  }
}

export function expectedText(task: import('./types').Task): string {
  switch (task.kind) {
    case 'classify':
      return task.correct.map((id) => task.options.find((o) => o.id === id)?.label ?? id).join(' / ');
    case 'form':
    case 'sentence':
      return task.mode === 'caseOnly' ? `${task.cell.case}. pád · ${task.answers[0]}` : task.answers.join(' / ');
    case 'table':
      return task.cells.map((c) => c.answers[0]).join(', ');
    case 'reverse':
      return task.correctCells.map(describeCell).join(', ');
  }
}

