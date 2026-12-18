/** Session setup form: defaults per stage, conversion to SessionConfig, remembered «last settings». */
import type { CaseNo, ExerciseId, Gender, Level, Settings, Vzor } from '../../domain/types';
import type { SessionConfig } from '../../domain/session';
import type { StageId } from '../../domain/generators';
import type { VocabSize } from '../../domain/vocab';
import { CASES, VZORY_BY_GENDER, genderOfVzor, isVzor } from '../../domain/cases';
import { levelRange } from '../../domain/hints';
import { browserStorage } from '../../storage/progress';

export type SetupExercise = ExerciseId | 'auto' | 'exam';

export interface SetupForm {
  genders: Gender[];
  vzory: Vzor[];
  exercise: SetupExercise;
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

export const STAGE_EXERCISES: Record<StageId, SetupExercise[]> = {
  0: ['auto', 'E0.1', 'E0.2', 'E0.3'],
  1: ['auto', 'E1.1', 'E1.2', 'E1.3', 'E1.4', 'E1.5'],
  2: ['auto', 'E2.2', 'E2.3', 'E2.4', 'E2.5'],
  3: ['auto', 'E3.1', 'E3.2', 'E3.3', 'E3.4', 'E3.5'],
  4: ['auto', 'E3.1', 'E3.2', 'E3.5', 'E4.1'],
  5: ['auto', 'E5.1', 'E5.2', 'E5.3', 'E5.4'],
  6: ['auto', 'exam'],
};

/** Hint levels selectable in the setup of a stage (SPEC §6.3). */
export function stageLevels(stage: StageId): Level[] {
  const scope = { 0: '', 1: '', 2: 'm2', 3: 'm3', 4: 'm4', 5: 'm5', 6: 'm6' }[stage];
  if (!scope) return [];
  const [lo, hi] = levelRange(scope);
  const out: Level[] = [];
  for (let l = lo; l <= hi; l++) out.push(l as Level);
  return out;
}

export const hasPatterns = (s: StageId) => s >= 2 && s <= 4;
export const hasGrammarFilters = (s: StageId) => s >= 2;
export const hasAnswerMode = (s: StageId) => s >= 2 && s <= 5;
export const hasVocab = (s: StageId) => s >= 3;
export const hasTriggers = (s: StageId) => s >= 5;

export function defaultForm(stage: StageId, settings: Settings): SetupForm {
  return {
    genders: stage === 4 ? ['ma'] : ['ma'],
    vzory: ['pán'],
    exercise: 'auto',
    number: settings.numberMode,
    cases: [...CASES],
    answerMode: settings.answerMode,
    level: 'auto',
    length: settings.sessionLength,
    vocab: 'core',
    includeIrregular: settings.includeIrregular,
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
  if (hasAnswerMode(stage)) c.answerMode = f.answerMode;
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

const KEY = 'cct.setup.v1';
const kv = browserStorage();

export function loadForm(stage: StageId, settings: Settings): SetupForm {
  const base = defaultForm(stage, settings);
  try {
    const raw = kv?.getItem(KEY);
    if (!raw) return base;
    const all = JSON.parse(raw) as Record<string, Partial<SetupForm>>;
    const saved = all[String(stage)];
    if (!saved) return base;
    const f = { ...base, ...saved };
    if (!STAGE_EXERCISES[stage].includes(f.exercise)) f.exercise = 'auto';
    if (f.level !== 'auto' && !stageLevels(stage).includes(f.level)) f.level = 'auto';
    delete f.wordIds;
    return f;
  } catch {
    return base;
  }
}

export function saveForm(stage: StageId, f: SetupForm): void {
  try {
    const raw = kv?.getItem(KEY);
    const all = raw ? (JSON.parse(raw) as Record<string, Partial<SetupForm>>) : {};
    const rest = { ...f };
    delete rest.wordIds;
    all[String(stage)] = rest;
    kv?.setItem(KEY, JSON.stringify(all));
  } catch {
    /* ignore */
  }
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
  if (ex && (STAGE_EXERCISES[stage] as string[]).includes(ex)) out.exercise = ex as SetupExercise;
  const words = q.get('words');
  if (words) {
    out.wordIds = words.split(',').filter(Boolean);
    out.genders = ['ma', 'mi', 'f', 'n'];
    out.vzory = Object.values(VZORY_BY_GENDER).flat();
  }
  return out;
}
