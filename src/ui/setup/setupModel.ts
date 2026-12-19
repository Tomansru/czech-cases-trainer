/** Session setup form: defaults per stage, conversion to SessionConfig, remembered «last settings». */
import type { CaseNo, Gender, Level, Vzor } from '../../domain/types';
import { SESSION_DEFAULTS, type SessionConfig } from '../../domain/session';
import { stageChoices, stageHasAnswerMode, stageLevels, type ExerciseChoice, type StageId } from '../../domain/exercises';
import type { VocabSize } from '../../domain/vocab';
import { CASES, VZORY_BY_GENDER, genderOfVzor, isVzor } from '../../domain/cases';
import { browserStorage, readStored, STORAGE_KEYS, writeStored } from '../../storage/storage';

export interface SetupForm {
  genders: Gender[];
  vzory: Vzor[];
  exercise: ExerciseChoice;
  number: 'sg' | 'pl' | 'both';
  cases: CaseNo[];
  answerMode: 'auto' | 'input' | 'choice';
  level: 'auto' | Level;
  length: 10 | 20 | 30 | 0;
  vocab: VocabSize;
  includeIrregular: boolean;
  usePortions: boolean;
  triggers: NonNullable<SessionConfig['triggers']>;
  templateLevel: 1 | 2 | 3;
  /** prefilled from links (stats «Тренировать эти слова»), not remembered */
  wordIds?: string[];
}

export const hasPatterns = (s: StageId) => s >= 2 && s <= 4;
export const hasGrammarFilters = (s: StageId) => s >= 2;
export const hasVocab = (s: StageId) => s >= 3;
export const hasTriggers = (s: StageId) => s >= 5;

function defaultForm(): SetupForm {
  return {
    genders: ['ma'],
    vzory: ['pán'],
    exercise: 'auto',
    number: SESSION_DEFAULTS.number,
    cases: [...CASES],
    answerMode: SESSION_DEFAULTS.answerMode,
    level: 'auto',
    length: SESSION_DEFAULTS.length,
    vocab: SESSION_DEFAULTS.vocab,
    includeIrregular: SESSION_DEFAULTS.includeIrregular,
    usePortions: true,
    triggers: 'all',
    templateLevel: 3,
  };
}

/** Patterns of the selected types that are selected. */
export function chosenVzory(f: SetupForm): Vzor[] {
  const avail = f.genders.flatMap((g) => VZORY_BY_GENDER[g]);
  return f.vzory.filter((v) => avail.includes(v));
}

/** Static check «по фильтрам нет заданий» (the engine may still find none — checked on start). */
export function formBlocked(stage: StageId, f: SetupForm): boolean {
  if (stage === 4) return f.genders.length === 0 || f.cases.length === 0;
  if (hasPatterns(stage)) return chosenVzory(f).length === 0 || f.cases.length === 0;
  if (hasGrammarFilters(stage)) return f.cases.length === 0;
  return false;
}

export function toConfig(stage: StageId, f: SetupForm): SessionConfig {
  const c: SessionConfig = { stage, length: f.length };
  if (f.exercise === 'exam') c.exam = true;
  else c.exercise = f.exercise;
  if (hasGrammarFilters(stage)) {
    c.number = f.number;
    c.cases = f.cases.length === 7 ? undefined : [...f.cases].sort();
    c.level = f.level;
  }
  if (stageHasAnswerMode(stage)) c.answerMode = f.answerMode;
  if (stage === 2 || stage === 3) c.vzory = chosenVzory(f);
  if (stage === 2) c.usePortions = f.usePortions;
  if (stage === 4) c.genders = [...f.genders];
  if (hasVocab(stage)) {
    c.vocab = f.vocab;
    c.includeIrregular = f.includeIrregular;
  }
  if (hasTriggers(stage)) {
    c.triggers = f.triggers;
    c.templateLevel = f.templateLevel;
  }
  if (f.wordIds?.length) {
    c.wordIds = f.wordIds;
    c.vocab = 'all';
  }
  return c;
}

// ---------------------------------------------------------------- remembered settings

const kv = browserStorage();
type SavedForms = Partial<Record<string, Partial<SetupForm>>>;
const isObj = (x: unknown): x is SavedForms => !!x && typeof x === 'object' && !Array.isArray(x);

function readForms(): SavedForms {
  const r = readStored(kv, STORAGE_KEYS.setup, (d) => (isObj(d) ? d : null));
  return r.status === 'ok' ? r.value : {};
}

export function loadForm(stage: StageId): SetupForm {
  const f = { ...defaultForm(), ...readForms()[String(stage)] };
  if (!stageChoices(stage).includes(f.exercise)) f.exercise = 'auto';
  if (f.level !== 'auto' && !stageLevels(stage).includes(f.level)) f.level = 'auto';
  delete f.wordIds;
  return f;
}

export function saveForm(stage: StageId, f: SetupForm): void {
  const rest = { ...f };
  delete rest.wordIds;
  writeStored(kv, STORAGE_KEYS.setup, { ...readForms(), [String(stage)]: rest });
}

/** Prefill from query parameters: ?vzor=pán&case=4&number=pl&words=id1,id2&exercise=E2.4 */
export function applyQuery(stage: StageId, f: SetupForm, q: URLSearchParams): SetupForm {
  const out = { ...f };
  const vz = q.get('vzor');
  if (vz && isVzor(vz)) {
    out.vzory = [vz];
    out.genders = [genderOfVzor(vz)];
  }
  const c = Number(q.get('case'));
  if (c >= 1 && c <= 7) out.cases = [c as CaseNo];
  const n = q.get('number');
  if (n === 'sg' || n === 'pl' || n === 'both') out.number = n;
  const ex = q.get('exercise');
  if (ex && (stageChoices(stage) as string[]).includes(ex)) out.exercise = ex as ExerciseChoice;
  const words = q.get('words');
  if (words) {
    out.wordIds = words.split(',').filter(Boolean);
    out.genders = ['ma', 'mi', 'f', 'n'];
    out.vzory = Object.values(VZORY_BY_GENDER).flat();
  }
  return out;
}
