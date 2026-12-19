/**
 * Core domain types. Pure TypeScript, no React/DOM.
 * Case numbers follow Czech tradition (1..7); array indices are 0..6.
 */

export type Gender = 'ma' | 'mi' | 'f' | 'n';

export type Vzor =
  | 'pán' | 'muž' | 'předseda' | 'soudce'
  | 'hrad' | 'stroj'
  | 'žena' | 'růže' | 'píseň' | 'kost'
  | 'město' | 'moře' | 'kuře' | 'stavení';

export type CaseNo = 1 | 2 | 3 | 4 | 5 | 6 | 7;
export type NumberKey = 'sg' | 'pl';
export type Level = 1 | 2 | 3 | 4 | 5 | 6;
export type Layer = 'pattern' | 'apply' | 'recog' | 'vzorPick';
export type AnswerMode = 'input' | 'choice' | 'table' | 'grid' | 'pick';
export type ConsonantType = 'hard' | 'soft' | 'ambiguous';

/** 7 cells (Nom..Ins); a cell is a list of accepted variants, [0] is the main one; [] = no form. */
export type CaseForms = string[][];

export interface Forms {
  sg: CaseForms;
  pl: CaseForms;
}

export interface Noun {
  id: string;
  lemma: string;
  gender: Gender;
  vzor: Vzor;
  forms: Forms;
  ru: string;
  tags: string[];
  /** smaller = more frequent */
  rank: number;
  irregular: boolean;
  /** stem alternation present somewhere in the paradigm (set by the dictionary builder) */
  alt?: boolean;
  /** singularia / pluralia tantum */
  only?: NumberKey;
  /** which preposition expresses "in/at" a place; default "v" */
  locPrep?: 'v' | 'na';
  note?: string;
  /** small semantic classes ("dish", "visitable-building", "readable"), optional */
  sets?: string[];
  /** vocabulary tier: 1 = core A1–A2, 2 = extended, 3 = rest (optional; fallback by rank, see vocab.ts) */
  tier?: 1 | 2 | 3;
}

export interface CellRef {
  vzor: Vzor;
  case: CaseNo;
  number: NumberKey;
}

export interface CaseNumber {
  case: CaseNo;
  number: NumberKey;
}

// ---------------------------------------------------------------- templates

export type AgrEntry = Record<Gender, string>;

export interface SlotConstraint {
  gender?: Gender[];
  tagsAny?: string[];
  tagsNone?: string[];
  /** the word must belong to at least one of these semantic sets (Noun.sets) */
  sets?: string[];
  vzor?: Vzor[];
  include?: string[];
  exclude?: string[];
  locPrep?: 'v' | 'na';
  /** words that came through `sets`: highest vocabulary tier (default 2, see templates.ts) */
  maxTier?: 1 | 2 | 3;
  maxRank?: number;
}

export type TriggerKind = 'prep' | 'verb' | 'numeral' | 'quantity' | 'function' | 'address';

export interface Template {
  id: string;
  cs: string;
  ru: string;
  case: CaseNo;
  number: NumberKey;
  numberFromContext?: boolean;
  slot: SlotConstraint;
  trigger: { kind: TriggerKind; key: string };
  why: string;
  ruTrap?: string;
  contrast?: string;
  level: 1 | 2 | 3;
  weight?: number;
}

export interface TemplatesFile {
  version: number;
  agr: Record<string, AgrEntry>;
  prepOverrides?: Record<string, string>;
  templates: Template[];
}

// ---------------------------------------------------------------- hints

export interface Supports {
  /** O1 highlighted cell in the pattern table */
  cell: boolean;
  /** O2 pattern table visible */
  table: boolean;
  /** O3 vzor name */
  vzor: boolean;
  /** O4 case name */
  caseName: boolean;
  /** O5 trigger highlighted */
  trigger: boolean;
  /** O6 gender badge */
  gender: boolean;
}

export type SupportKey = keyof Supports;

// ---------------------------------------------------------------- tasks

export type ExerciseId =
  | 'E0.1' | 'E0.2'
  | 'E1.1' | 'E1.2' | 'E1.3' | 'E1.4' | 'E1.5'
  | 'E2.2' | 'E2.3' | 'E2.4' | 'E2.5'
  | 'E3.1' | 'E3.2' | 'E3.3' | 'E3.4' | 'E3.5'
  | 'E4.1'
  | 'E5.1' | 'E5.2' | 'E5.3' | 'E5.4'
  | 'E6';

export interface Lexeme {
  /** dictionary id; pattern words have id "vzor:<vzor>" */
  id: string;
  lemma: string;
  ru?: string;
  gender: Gender;
  vzor: Vzor;
  irregular: boolean;
  note?: string;
}

export interface Option {
  id: string;
  label: string;
  /** small caption under the label, optional */
  hint?: string;
}

export interface TaskBase {
  /** sequence number in the session (0-based) */
  seq: number;
  exercise: ExerciseId;
  /** normal flow, in-session repeat after an error, or "Работа над ошибками" */
  origin: 'main' | 'repeat' | 'errors';
}

/** Russian case of the highlighted word in a stage-0 pair (Russian has no vocative). */
export type RuCase = 'nom' | 'gen' | 'dat' | 'acc' | 'ins' | 'loc';

/** E0.2: a Czech sentence with one noun slot and its Russian translation. */
export interface CasePair {
  id: string;
  /** Czech sentence with exactly one «{slot}» */
  cs: string;
  /** dictionary form shown in brackets */
  lemma: string;
  /** the correct form in the slot */
  form: string;
  /** pattern of the noun (splits the form into stem + ending) */
  vzor: Vzor;
  case: CaseNo;
  number: NumberKey;
  /** Russian translation; the noun is wrapped in ** ** */
  ru: string;
  ruCase: RuCase;
  /** what governs the case: preposition, verb, function */
  trigger: string;
  why: string;
  /** required when the Czech case differs from the Russian one */
  trap?: string;
}

/** Category pick (stages 0 and 1). */
export interface ClassifyTask extends TaskBase {
  kind: 'classify';
  prompt: string;
  /** the Czech word with highlighted last letter, or (E0.2) the sentence with the noun in brackets */
  subject?: { text: string; highlight?: [number, number] };
  /** extra badges, e.g. gender label */
  badges?: string[];
  options: Option[];
  correct: string[];
  explain: string;
  /** SimpleStat key, e.g. "E0.1", "E1.3:hrad-stroj" */
  statKey: string;
  /** E1.1/E1.2: the letter (for per-letter stats) */
  letter?: string;
  /** E0.2: the sentence pair (Czech sentence → case, compared with Russian) */
  pair?: CasePair;
  /** E1.2-E1.5: the noun */
  lexeme?: Lexeme;
  /** E1.3-E1.5 also train the vzorPick layer */
  vzorPick?: boolean;
}

export interface FormTask extends TaskBase {
  kind: 'form';
  layer: 'pattern' | 'apply';
  lexeme: Lexeme;
  cell: CellRef;
  answers: string[];
  mode: 'input' | 'choice';
  options?: string[];
  level: Level;
  supports: Supports;
  scope: string;
}

export interface TableTask extends TaskBase {
  kind: 'table';
  layer: 'pattern' | 'apply';
  lexeme: Lexeme;
  cells: { cell: CellRef; answers: string[] }[];
  scope: string;
}

export interface ReverseTask extends TaskBase {
  kind: 'reverse';
  layer: 'pattern' | 'apply';
  lexeme: Lexeme;
  form: string;
  correctCells: CaseNumber[];
  /** which number rows the grid shows */
  numbers: NumberKey[];
  source: CellRef;
  scope: string;
}

export type SentencePartKind = 'text' | 'prep' | 'agr' | 'slot';

export interface SentencePart {
  kind: SentencePartKind;
  /** display text; for the slot this is the canonical answer (hide it until answered) */
  text: string;
  /** inside [[...]] trigger markup */
  trigger: boolean;
}

export type StepKind = 'vzor' | 'case' | 'form';

export interface SentenceTask extends TaskBase {
  kind: 'sentence';
  templateId: string;
  parts: SentencePart[];
  /** Russian frame with the lemma in brackets */
  ru: string;
  why: string;
  ruTrap?: string;
  contrastExample?: string;
  triggerKey: string;
  triggerKind: TriggerKind;
  lexeme: Lexeme;
  cell: CellRef;
  answers: string[];
  mode: 'input' | 'choice' | 'caseOnly';
  options?: string[];
  /** explicit steps; stage 5 = ['form'] (or ['case'] for caseOnly), stage 6 = per level */
  steps: StepKind[];
  /** options for the vzor step (stage 6) */
  vzorOptions?: Vzor[];
  numberFromContext: boolean;
  /** number badge visible (hidden at L6 when the number follows from context) */
  showNumber: boolean;
  /** the case step also asks for the number (stage 6 + numberFromContext) */
  askNumber: boolean;
  level: Level;
  supports: Supports;
  scope: string;
  /** template text before the slot; lets "bez kávy" typed together count as correct */
  before: string;
  exam?: boolean;
}

export type Task = ClassifyTask | FormTask | TableTask | ReverseTask | SentenceTask;

// ---------------------------------------------------------------- answers & verdicts

export type WrongReason = 'otherCell' | 'lengthMatters' | 'russism' | 'unknown';

export type Verdict =
  | { kind: 'correct'; variantIndex: number }
  | { kind: 'diacritics'; expected: string }
  | { kind: 'wrong'; reason: WrongReason; cells?: CaseNumber[] }
  | { kind: 'empty' };

/** What the UI passes to `answer()`. */
export type AnswerInput =
  | { kind: 'text'; value: string }
  | { kind: 'option'; value: string }
  | { kind: 'table'; values: Record<string, string> } // key = cellKey(case, number), e.g. "3|sg"
  | { kind: 'grid'; cells: CaseNumber[] }
  | { kind: 'vzor'; value: Vzor }
  | { kind: 'case'; value: CaseNo; number?: NumberKey };

export interface AnswerEvent {
  layer: Layer | 'simple';
  key: string;
  correct: boolean;
  hinted: boolean;
  diacriticSlip: boolean;
  mode: AnswerMode;
  effectiveLevel: Level;
  rtMs: number;
  wordId?: string;
  triggerKey?: string;
  scope?: string;
  /** stage-1 letter stats */
  letter?: string;
  /** vzorPick: the vzor the user chose (confusion matrix) */
  chosen?: string;
  /** count this event in the daily answer counter (one per task) */
  countsAsAnswer?: boolean;
}

// ---------------------------------------------------------------- progress (localStorage schema v1)

export type Box = 0 | 1 | 2 | 3 | 4 | 5;

export interface UnitState {
  box: Box;
  due: number;
  last: number;
  seen: number;
  correct: number;
  wrong: number;
  streak: number;
  ema: number;
  rtEma?: number;
}

export interface ScopeLevelState {
  level: Level;
  auto: boolean;
  window: boolean[];
}

export interface SimpleStat {
  recent: boolean[];
  seen: number;
  correct: number;
}

export interface DayStat {
  answers: number;
  correct: number;
  ms: number;
}

export interface ProgressV1 {
  version: 1;
  createdAt: string;
  updatedAt: string;
  units: Record<Layer, Record<string, UnitState>>;
  levels: Record<string, ScopeLevelState>;
  simple: Record<string, SimpleStat>;
  letters: Record<string, { seen: number; wrong: number }>;
  triggers: Record<string, { seen: number; wrong: number }>;
  confusion: Record<string, Record<string, number>>;
  hardWords: Record<string, { wrong: number; okStreak: number; last: number }>;
  starred: string[];
  portions: Record<string, number>;
  days: Record<string, DayStat>;
  streak: { current: number; best: number; lastDay: string };
  diacriticSlips: number;
  moduleDone: Record<string, string>;
}

export type Progress = ProgressV1;

export interface SettingsV1 {
  version: 1;
  theme: 'system' | 'light' | 'dark';
  forgiveDiacritics: boolean;
  numberMode: 'sg' | 'pl' | 'both';
  sessionLength: 10 | 20 | 30 | 0;
  answerMode: 'auto' | 'input' | 'choice';
  maxRank: 500 | 1000 | 2000 | 0;
  includeIrregular: boolean;
  showKeyboard: 'auto' | 'always' | 'never';
  sound: boolean;
  dailyGoal: number;
}

export type Settings = SettingsV1;
