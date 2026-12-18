/**
 * Reference tables of the 14 declension patterns (SPEC §4.1–4.4).
 *
 * THIS IS THE SINGLE SOURCE OF TRUTH for pattern paradigms in the app
 * (reference screen, stage 2, ending highlighting, distractors, rule detection).
 * Nouns from the dictionary always use their own forms from nouns.json.
 *
 * Notation in the compact strings below: cells separated by spaces (Nom Gen Dat Acc Voc Loc Ins),
 * variants inside a cell separated by "/", the first variant is the main one. In ending strings "-" = zero ending.
 */
import type { CaseForms, Forms, Gender, NumberKey, Vzor } from './types';
import { VZORY } from './cases';

export interface Pattern {
  vzor: Vzor;
  gender: Gender;
  /** «муж. одуш., твёрдый» */
  ruLabel: string;
  /** «Ma + твёрдая/двойственная согласная» */
  rule: string;
  forms: Forms;
  /** endings of the pattern word itself, aligned with `forms`; "" = zero ending */
  endings: Forms;
  /**
   * Endings accepted for OTHER nouns of the pattern when splitting a form into stem + ending
   * (superset of `endings`: hrad gen -a, pán voc -u, loc pl -ích …). Used by splitEnding/detectRules.
   */
  splitEndings: Forms;
  stem: string;
  /** neighbours most often confused with this pattern (distractors, §5.2) */
  neighbours: Vzor[];
  notes: string[];
}

function cells(s: string): CaseForms {
  const parts = s.trim().split(/\s+/);
  if (parts.length !== 7) throw new Error(`pattern row must have 7 cells: ${s}`);
  return parts.map((c) => c.split('/').map((v) => (v === '-' ? '' : v)));
}

function row(sg: string, pl: string): Forms {
  return { sg: cells(sg), pl: cells(pl) };
}

interface Def {
  gender: Gender;
  ruLabel: string;
  rule: string;
  stem: string;
  forms: [string, string];
  endings: [string, string];
  split: [string, string];
  neighbours: Vzor[];
  notes: string[];
}

const DEFS: Record<Vzor, Def> = {
  // ---------------------------------------------------------------- Ma
  pán: {
    gender: 'ma',
    ruLabel: 'муж. одуш., твёрдый',
    rule: 'Ma + твёрдая или двойственная согласная',
    stem: 'pán',
    forms: [
      'pán pána pánovi/pánu pána pane pánovi/pánu pánem',
      'páni/pánové pánů pánům pány páni/pánové pánech pány',
    ],
    endings: ['- a ovi/u a e ovi/u em', 'i/ové ů ům y i/ové ech y'],
    split: ['- a ovi/u a e/u ovi/u em', 'i/ové/é ů ům y i/ové/é ech/ích y'],
    neighbours: ['muž', 'hrad', 'předseda'],
    notes: [
      'В звательном pane гласная сокращается — особенность самого слова pán; у других слов основа не меняется: student → studente.',
      'После k, h, ch звательный на -u: kluk → kluku.',
    ],
  },
  muž: {
    gender: 'ma',
    ruLabel: 'муж. одуш., мягкий',
    rule: 'Ma + мягкая согласная (а также -tel, -ec, -ář, -íř, -eč)',
    stem: 'muž',
    forms: [
      'muž muže mužovi/muži muže muži mužovi/muži mužem',
      'muži/mužové mužů mužům muže muži/mužové mužích muži',
    ],
    endings: ['- e ovi/i e i ovi/i em', 'i/ové ů ům e i/ové ích i'],
    split: ['- e ovi/i e i/e ovi/i em', 'i/ové/é ů ům e i/ové/é ích i'],
    neighbours: ['pán', 'stroj', 'soudce'],
    notes: ['Слова на -tel имеют 1. pád мн. ч. на -é: učitelé.', 'Слова на -ec: звательный -če (otec → otče).'],
  },
  předseda: {
    gender: 'ma',
    ruLabel: 'муж. одуш. на -a',
    rule: 'Ma + -a',
    stem: 'předsed',
    forms: [
      'předseda předsedy předsedovi předsedu předsedo předsedovi předsedou',
      'předsedové předsedů předsedům předsedy předsedové předsedech předsedy',
    ],
    endings: ['a y ovi u o ovi ou', 'ové ů ům y ové ech y'],
    split: ['a y ovi u o ovi ou', 'ové/é ů ům y ové/é ech/ích y'],
    neighbours: ['žena', 'pán'],
    notes: [
      'Слова на -ista, -ita: 1. pád мн. ч. -é (turisté).',
      'После k, g, h, ch в 6. pádě мн. ч. чередование и -ích (kolega → o kolezích).',
    ],
  },
  soudce: {
    gender: 'ma',
    ruLabel: 'муж. одуш. на -e',
    rule: 'Ma + -e',
    stem: 'soudc',
    forms: [
      'soudce soudce soudci/soudcovi soudce soudce soudci/soudcovi soudcem',
      'soudci/soudcové soudců soudcům soudce soudci/soudcové soudcích soudci',
    ],
    endings: ['e e i/ovi e e i/ovi em', 'i/ové ů ům e i/ové ích i'],
    split: ['e e i/ovi e e i/ovi em', 'i/ové ů ům e i/ové ích i'],
    neighbours: ['muž', 'růže'],
    notes: [],
  },
  // ---------------------------------------------------------------- Mi
  hrad: {
    gender: 'mi',
    ruLabel: 'муж. неодуш., твёрдый',
    rule: 'Mi + твёрдая или двойственная согласная',
    stem: 'hrad',
    forms: [
      'hrad hradu hradu hrad hrade hradu/hradě hradem',
      'hrady hradů hradům hrady hrady hradech hrady',
    ],
    endings: ['- u u - e u/ě em', 'y ů ům y y ech y'],
    split: ['- u/a u - e/u u/ě/e em', 'y ů ům y y ech/ích/ách y'],
    neighbours: ['stroj', 'pán', 'město'],
    notes: [
      '2. pád ед. ч. у части слов на -a: les → lesa, oběd → oběda.',
      '6. pád ед. ч. -u или -ě/-e: v parku, v lese, v obchodě.',
    ],
  },
  stroj: {
    gender: 'mi',
    ruLabel: 'муж. неодуш., мягкий',
    rule: 'Mi + мягкая согласная',
    stem: 'stroj',
    forms: [
      'stroj stroje stroji stroj stroji stroji strojem',
      'stroje strojů strojům stroje stroje strojích stroji',
    ],
    endings: ['- e i - i i em', 'e ů ům e e ích i'],
    split: ['- e i - i i em', 'e ů ům e e ích i'],
    neighbours: ['hrad', 'muž'],
    notes: ['Часть слов на -l склоняется по stroj: cíl — cíle, kašel — kašle.'],
  },
  // ---------------------------------------------------------------- F
  žena: {
    gender: 'f',
    ruLabel: 'жен. на -a',
    rule: 'F + -a',
    stem: 'žen',
    forms: [
      'žena ženy ženě ženu ženo ženě ženou',
      'ženy žen ženám ženy ženy ženách ženami',
    ],
    endings: ['a y ě u o ě ou', 'y - ám y y ách ami'],
    split: ['a y ě/e u o ě/e ou', 'y - ám y y ách ami'],
    neighbours: ['růže', 'předseda', 'město'],
    notes: ['3. и 6. pád ед. ч.: k→c, h→z, ch→š, r→ř (matka → matce, Praha → Praze).'],
  },
  růže: {
    gender: 'f',
    ruLabel: 'жен. на -e/-ě',
    rule: 'F + -e / -ě',
    stem: 'růž',
    forms: [
      'růže růže růži růži růže růži růží',
      'růže růží růžím růže růže růžích růžemi',
    ],
    endings: ['e e i i e i í', 'e í ím e e ích emi'],
    split: ['e/ě e/ě i i e/ě i í', 'e/ě í/- ím e/ě e/ě ích emi/ěmi'],
    neighbours: ['žena', 'píseň', 'moře'],
    notes: ['2. pád мн. ч. у слов на -ice нулевой: ulice → ulic.'],
  },
  píseň: {
    gender: 'f',
    ruLabel: 'жен. на согласную (2. pád -e/-ě)',
    rule: 'F + согласная, 2. pád ед. ч. на -e/-ě',
    stem: 'písn',
    forms: [
      'píseň písně písni píseň písni písni písní',
      'písně písní písním písně písně písních písněmi',
    ],
    endings: ['- ě i - i i í', 'ě í ím ě ě ích ěmi'],
    split: ['- e/ě i - i i í', 'e/ě í ím e/ě e/ě ích emi/ěmi'],
    neighbours: ['kost', 'růže'],
    notes: ['Беглое -e-: píseň → písně.'],
  },
  kost: {
    gender: 'f',
    ruLabel: 'жен. на согласную (2. pád -i)',
    rule: 'F + согласная, 2. pád ед. ч. на -i (все на -ost)',
    stem: 'kost',
    forms: [
      'kost kosti kosti kost kosti kosti kostí',
      'kosti kostí kostem kosti kosti kostech kostmi',
    ],
    endings: ['- i i - i i í', 'i í em i i ech mi'],
    split: ['- i i - i i í', 'i í em i i ech mi'],
    neighbours: ['píseň'],
    notes: ['Все слова на -ost склоняются по kost.'],
  },
  // ---------------------------------------------------------------- N
  město: {
    gender: 'n',
    ruLabel: 'сред. на -o',
    rule: 'N + -o',
    stem: 'měst',
    forms: [
      'město města městu město město městě/městu městem',
      'města měst městům města města městech městy',
    ],
    endings: ['o a u o o ě/u em', 'a - ům a a ech y'],
    split: ['o a u o o ě/e/u em', 'a - ům a a ech/ách/ích y'],
    neighbours: ['moře', 'hrad', 'žena'],
    notes: ['6. pád ед. ч. -ě/-e или -u: ve městě, v autě, v kině; v metru, v mléku.'],
  },
  moře: {
    gender: 'n',
    ruLabel: 'сред. на -e/-ě',
    rule: 'N + -e / -ě',
    stem: 'moř',
    forms: [
      'moře moře moři moře moře moři mořem',
      'moře moří mořím moře moře mořích moři',
    ],
    endings: ['e e i e e i em', 'e í ím e e ích i'],
    split: ['e/ě e/ě i e/ě e/ě i em/ěm', 'e/ě í/- ím e/ě e/ě ích i'],
    neighbours: ['město', 'růže', 'kuře'],
    notes: ['2. pád мн. ч. у слов на -iště нулевой: letiště → letišť.'],
  },
  kuře: {
    gender: 'n',
    ruLabel: 'сред. на -e/-ě с наращением -et-/-at-',
    rule: 'N + -e / -ě, детёныши и др. (наращение -et- / -at-)',
    stem: 'kuř',
    forms: [
      'kuře kuřete kuřeti kuře kuře kuřeti kuřetem',
      'kuřata kuřat kuřatům kuřata kuřata kuřatech kuřaty',
    ],
    endings: ['e ete eti e e eti etem', 'ata at atům ata ata atech aty'],
    split: ['e/ě ete/ěte eti/ěti e/ě e/ě eti/ěti etem/ětem', 'ata at atům ata ata atech aty'],
    neighbours: ['moře'],
    notes: ['Детёныши и немногие другие: zvíře, děvče, kotě, štěně, rajče.'],
  },
  stavení: {
    gender: 'n',
    ruLabel: 'сред. на -í',
    rule: 'N + -í',
    stem: 'staven',
    forms: [
      'stavení stavení stavení stavení stavení stavení stavením',
      'stavení stavení stavením stavení stavení staveních staveními',
    ],
    endings: ['í í í í í í ím', 'í í ím í í ích ími'],
    split: ['í í í í í í ím', 'í í ím í í ích ími'],
    neighbours: ['moře', 'růže'],
    notes: ['Почти все формы совпадают; различаются только 7. pád ед. ч. и 3., 6., 7. pád мн. ч.'],
  },
};

export const PATTERNS: Record<Vzor, Pattern> = Object.fromEntries(
  VZORY.map((v) => {
    const d = DEFS[v];
    const p: Pattern = {
      vzor: v,
      gender: d.gender,
      ruLabel: d.ruLabel,
      rule: d.rule,
      stem: d.stem,
      forms: row(d.forms[0], d.forms[1]),
      endings: row(d.endings[0], d.endings[1]),
      splitEndings: row(d.split[0], d.split[1]),
      neighbours: d.neighbours,
      notes: d.notes,
    };
    return [v, p];
  }),
) as Record<Vzor, Pattern>;

export function getPattern(v: Vzor): Pattern {
  return PATTERNS[v];
}

/** Main ending of the pattern for a cell ("" = zero). */
export function patternEnding(v: Vzor, c: number, n: NumberKey): string {
  return PATTERNS[v].endings[n][c - 1][0];
}
