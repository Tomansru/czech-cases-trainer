/**
 * Rule detection for explanations (SPEC §4.7, §9.3).
 * Rules never generate forms: they compare the dictionary form with the lemma and the pattern endings.
 */
import type { CaseNo, Gender, NumberKey, Vzor } from './types';
import { hasPatternEnding, lemmaStem, splitEnding } from './endings';
import { orthoBase } from './normalize';
import { isVowel } from './consonants';

export type RuleId =
  | 'variant'
  | 'fleeting-e'
  | 'u-o'
  | 'vowel-short'
  | 'pal-loc-sg-f'
  | 'e-vs-ě'
  | 'pal-nom-pl-ma'
  | 'pal-loc-pl'
  | 'pal-loc-sg-m'
  | 'dat-loc-ovi'
  | 'gen-a-mi'
  | 'loc-e-vs-u'
  | 'nom-pl-ove'
  | 'nom-pl-e'
  | 'voc-u'
  | 'voc-ře'
  | 'voc-če'
  | 'gen-pl-zero'
  | 'acc-pl-ma'
  | 'ins-pl-ma'
  | 'irregular';

export interface RuleText {
  id: RuleId;
  title: string;
  text: string;
  examples: string[];
}

export const RULE_TEXTS: Record<RuleId, RuleText> = {
  variant: { id: 'variant', title: 'Несколько вариантов', text: 'В этой клетке допустимо несколько форм — засчитывается любая.', examples: ['pánovi / pánu', 'městě / městu', 'páni / pánové'] },
  'fleeting-e': { id: 'fleeting-e', title: 'Беглое -e-', text: 'Гласная -e- в последнем слоге исчезает, как только появляется окончание (и, наоборот, появляется в нулевом 2. pádě мн. ч.).', examples: ['pes → psa', 'otec → otce', 'píseň → písně', 'sestra → sester', 'okno → oken'] },
  'u-o': { id: 'u-o', title: 'ů → o', text: 'Долгое ů в основе становится o, когда к слову добавляется окончание.', examples: ['dům → domu', 'stůl → stolu', 'kůň → koně'] },
  'vowel-short': { id: 'vowel-short', title: 'Сокращение гласной', text: 'Долгая гласная основы в некоторых формах сокращается. Это свойство конкретного слова — его запоминают.', examples: ['vítr → větru', 'kráva → krav', 'práce → prací', 'pán → pane'] },
  'pal-loc-sg-f': { id: 'pal-loc-sg-f', title: 'Чередование перед -e/-ě (жен. род)', text: 'В 3. и 6. pádě ед. ч. перед -e/-ě согласная меняется: k→c, h→z, ch→š, r→ř, g→z.', examples: ['matka → matce', 'Praha → Praze', 'sestra → sestře', 'kniha → knize'] },
  'e-vs-ě': { id: 'e-vs-ě', title: '-ě или -e', text: 'После d, t, n, b, p, v, m, f пишется -ě; после l, s, z и мягких — -e. Звучит по-разному: dě = [ďe], mě = [mňe].', examples: ['voda → vodě', 'mapa → mapě', 'škola → škole', 'mísa → míse'] },
  'pal-nom-pl-ma': { id: 'pal-nom-pl-ma', title: 'Чередование в 1. pádě мн. ч.', text: 'У одушевлённых мужских перед окончанием -i: k→c, h→z, ch→š, r→ř.', examples: ['kluk → kluci', 'Čech → Češi', 'doktor → doktoři'] },
  'pal-loc-pl': { id: 'pal-loc-pl', title: 'Чередование в 6. pádě мн. ч.', text: 'После k, h, ch, g окончание -ích и чередование: k→c, h→z, ch→š.', examples: ['kluk → o klucích', 'park → v parcích', 'jablko → v jablcích'] },
  'pal-loc-sg-m': { id: 'pal-loc-sg-m', title: 'Чередование в 6. pádě ед. ч.', text: 'У части слов hrad/město в 6. pádě перед -e чередование k→c, h→z, r→ř (часто есть и вариант на -u).', examples: ['rok → v roce', 'jazyk → v jazyce / jazyku', 'mléko → v mléce'] },
  'dat-loc-ovi': { id: 'dat-loc-ovi', title: '-ovi у одушевлённых', text: 'В 3. и 6. pádě ед. ч. одушевлённые мужские получают -ovi (одиночное слово, последнее в цепочке) или -u/-i (перед другим словом).', examples: ['bratrovi', 'panu doktoru Novákovi', 'k lékaři / lékařovi'] },
  'gen-a-mi': { id: 'gen-a-mi', title: '2. pád на -a', text: 'Небольшая группа неодушевлённых мужских имеет во 2. pádě ед. ч. -a вместо -u. Список закрытый — запоминается.', examples: ['les → lesa', 'oběd → oběda', 'chléb → chleba', 'jazyk → jazyka'] },
  'loc-e-vs-u': { id: 'loc-e-vs-u', title: '6. pád: -ě/-e или -u', text: 'У hrad/město в 6. pádě ед. ч. либо -ě/-e (старые бытовые слова, места), либо -u (почти всегда после k, g, h, ch; абстрактные и заимствованные).', examples: ['v lese', 'v obchodě', 've městě', 'v parku', 'v hotelu', 'v metru'] },
  'nom-pl-ove': { id: 'nom-pl-ove', title: '1. pád мн. ч. на -ové', text: 'Окончание -ové: односложные, родство, на -g, часть народов, мужские на -a.', examples: ['synové', 'pánové', 'biologové', 'kolegové'] },
  'nom-pl-e': { id: 'nom-pl-e', title: '1. pád мн. ч. на -é', text: 'Окончание -é у слов на -tel, -an, -ista.', examples: ['učitelé', 'občané', 'turisté'] },
  'voc-u': { id: 'voc-u', title: 'Звательный на -u', text: 'После k, h, ch в 5. pádě окончание -u.', examples: ['kluk → kluku', 'Marek → Marku', 'hoch → hochu'] },
  'voc-ře': { id: 'voc-ře', title: 'Звательный на -ře', text: 'Если r стоит после согласной, в 5. pádě r → ř + e.', examples: ['Petr → Petře', 'bratr → bratře', 'но doktor → doktore'] },
  'voc-če': { id: 'voc-če', title: 'Звательный на -če', text: 'Слова на -ec в 5. pádě: -ec → -če.', examples: ['otec → otče', 'chlapec → chlapče'] },
  'gen-pl-zero': { id: 'gen-pl-zero', title: 'Нулевой 2. pád мн. ч.', text: 'У слов на -ice, -yně, -iště 2. pád мн. ч. без окончания.', examples: ['ulice → ulic', 'přítelkyně → přítelkyň', 'letiště → letišť'] },
  'acc-pl-ma': { id: 'acc-pl-ma', title: '4. pád мн. ≠ 2. pád мн.', text: 'У одушевлённых мужских 4. pád мн. ч. НЕ совпадает со 2.: -y (pán) / -e (muž). «Вижу студентов» = vidím studenty.', examples: ['vidím studenty', 'mám rád psy', 'znám ty muže'] },
  'ins-pl-ma': { id: 'ins-pl-ma', title: '7. pád мн.: не -ami', text: 'У мужского и среднего рода 7. pád мн. ч. -y (твёрдые) или -i (мягкие), а не -ami.', examples: ['s kamarády', 's učiteli', 's auty', 'před domy'] },
  irregular: { id: 'irregular', title: 'Исключение', text: 'Эта форма нерегулярна — запомните её.', examples: [] },
};

interface RuleNoun {
  lemma: string;
  gender: Gender;
  vzor: Vzor;
  forms: { sg: string[][]; pl: string[][] };
  irregular?: boolean;
  only?: NumberKey;
}

const PAL: [string, string][] = [
  ['ch', 'š'],
  ['k', 'c'],
  ['h', 'z'],
  ['g', 'z'],
  ['r', 'ř'],
];

function palatalized(lemmaStemStr: string, formStem: string): boolean {
  for (const [from, to] of PAL) {
    if (lemmaStemStr.endsWith(from) && formStem === lemmaStemStr.slice(0, -from.length) + to) return true;
  }
  return false;
}

const SHORT: Record<string, string[]> = {
  á: ['a'],
  é: ['e'],
  í: ['i', 'ě', 'e'],
  ý: ['y'],
  ú: ['u', 'o'],
  ó: ['o'],
};

function onlyShortened(longS: string, shortS: string): boolean {
  if (longS.length !== shortS.length || longS === shortS) return false;
  let diff = 0;
  for (let i = 0; i < longS.length; i++) {
    if (longS[i] === shortS[i]) continue;
    if (!(SHORT[longS[i]] ?? []).includes(shortS[i])) return false;
    diff++;
  }
  return diff > 0;
}

function isCons(ch: string | undefined): boolean {
  return !!ch && /\p{L}/u.test(ch) && !isVowel(ch);
}

export interface DetectOptions {
  /** include rules that are shown only after an error (acc-pl-ma, ins-pl-ma) */
  onError?: boolean;
}

/** Rule ids applicable to noun's form in the cell, in table order (SPEC §9.3). */
export function detectRules(noun: RuleNoun, c: CaseNo, n: NumberKey, opts: DetectOptions = {}): RuleId[] {
  const cell = noun.forms[n][c - 1] ?? [];
  if (cell.length === 0) return [];
  const form = cell[0].toLocaleLowerCase('cs');
  const lemma = noun.lemma.toLocaleLowerCase('cs');
  const lStem = lemmaStem(noun);
  const split = splitEnding(form, noun, c, n);
  const fStem = split.stem.toLocaleLowerCase('cs');
  const out: RuleId[] = [];
  const isLemmaForm = form === lemma;

  // fleeting-e
  {
    const m = /^(.*)[eě]([^aáeéěiíoóuúůyý]{1,2})$/u.exec(orthoBase(lemma));
    let fires = false;
    if (m && !isLemmaForm && noun.only !== 'pl') {
      const [, x, cl] = m;
      const fb = orthoBase(form);
      if (fb.startsWith(x + cl) && !fb.startsWith(x + 'e' + cl)) fires = true;
    }
    if (!fires && c === 2 && n === 'pl' && split.ending === '' && !isVowel(form.slice(-1))) {
      const ls = orthoBase(lStem);
      const fb = orthoBase(form);
      if (ls.length >= 2 && isCons(ls.slice(-1)) && isCons(ls.slice(-2, -1))) {
        if (fb === ls.slice(0, -1) + 'e' + ls.slice(-1)) fires = true;
      }
    }
    if (fires) out.push('fleeting-e');
  }
  // u-o
  if (!isLemmaForm) {
    const i = lemma.indexOf('ů');
    if (i >= 0 && form[i] === 'o' && form.slice(0, i) === lemma.slice(0, i)) out.push('u-o');
  }
  // vowel-short
  if (!isLemmaForm && !out.includes('u-o') && onlyShortened(lStem, fStem)) out.push('vowel-short');
  // pal-loc-sg-f
  if (noun.vzor === 'žena' && (c === 3 || c === 6) && n === 'sg' && palatalized(lStem, fStem)) out.push('pal-loc-sg-f');
  // e-vs-ě
  if (
    (noun.vzor === 'žena' || noun.vzor === 'hrad' || noun.vzor === 'město') &&
    (split.ending === 'ě' || split.ending === 'e') &&
    fStem === lStem &&
    !(c === 5)
  )
    out.push('e-vs-ě');
  // pal-nom-pl-ma
  if (noun.gender === 'ma' && (c === 1 || c === 5) && n === 'pl' && palatalized(lStem, fStem)) out.push('pal-nom-pl-ma');
  // pal-loc-pl
  if (c === 6 && n === 'pl' && /(cích|zích|ších)$/u.test(form) && /(k|h|ch|g)$/u.test(lStem)) out.push('pal-loc-pl');
  // pal-loc-sg-m
  if ((noun.vzor === 'hrad' || noun.vzor === 'město') && c === 6 && n === 'sg' && palatalized(lStem, fStem))
    out.push('pal-loc-sg-m');
  // dat-loc-ovi
  if (noun.gender === 'ma' && (c === 3 || c === 6) && n === 'sg') out.push('dat-loc-ovi');
  // gen-a-mi
  if (noun.vzor === 'hrad' && c === 2 && n === 'sg' && form.endsWith('a')) out.push('gen-a-mi');
  // loc-e-vs-u
  if ((noun.vzor === 'hrad' || noun.vzor === 'město') && c === 6 && n === 'sg') out.push('loc-e-vs-u');
  // nom-pl-ove / nom-pl-e
  if (noun.gender === 'ma' && (c === 1 || c === 5) && n === 'pl') {
    if (form.endsWith('ové')) out.push('nom-pl-ove');
    else if (form.endsWith('é')) out.push('nom-pl-e');
  }
  // vocative
  if (c === 5 && n === 'sg') {
    if (noun.vzor === 'pán' && form.endsWith('u')) out.push('voc-u');
    if (form.endsWith('ře') && /[^aáeéěiíoóuúůyý]r$/u.test(lemma)) out.push('voc-ře');
    if (lemma.endsWith('ec') && form.endsWith('če')) out.push('voc-če');
  }
  // gen-pl-zero
  if ((noun.vzor === 'růže' || noun.vzor === 'moře') && c === 2 && n === 'pl' && !form.endsWith('í')) out.push('gen-pl-zero');
  // error-only rules
  if (opts.onError) {
    if (noun.gender === 'ma' && c === 4 && n === 'pl') out.push('acc-pl-ma');
    if ((noun.gender === 'ma' || noun.gender === 'mi' || noun.gender === 'n') && c === 7 && n === 'pl') out.push('ins-pl-ma');
  }
  // irregular: the form is not stem + a pattern ending, and no alternation rule explains it
  const explainingRules: RuleId[] = ['fleeting-e', 'u-o', 'vowel-short', 'pal-loc-sg-f', 'pal-nom-pl-ma', 'pal-loc-pl', 'pal-loc-sg-m', 'voc-u', 'voc-ře', 'voc-če', 'gen-pl-zero'];
  const explained = out.some((r) => explainingRules.includes(r));
  const regular = cell.some((v) => hasPatternEnding(v, noun.vzor, c, n, lStem));
  if (!explained && (!regular || (noun.irregular && !regular))) out.push('irregular');
  if (cell.length > 1) out.push('variant');
  return out;
}

/** Rules for the feedback panel: at most `max`, table order, `variant` last. */
export function rulesForFeedback(ids: RuleId[], max = 2): RuleText[] {
  const main = ids.filter((r) => r !== 'variant');
  const ordered = ids.includes('variant') ? [...main, 'variant' as RuleId] : main;
  return ordered.slice(0, max).map((id) => RULE_TEXTS[id]);
}

/** Rules that indicate an "interesting" form (alternation, irregularity, variants) — stage 3 picks these 30% of the time. */
export function isInterestingCell(noun: RuleNoun, c: CaseNo, n: NumberKey): boolean {
  const ids = detectRules(noun, c, n);
  return ids.some((r) => r !== 'dat-loc-ovi' && r !== 'loc-e-vs-u' && r !== 'e-vs-ě');
}
