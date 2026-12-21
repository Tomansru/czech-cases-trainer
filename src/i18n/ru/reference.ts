/** Reference screen («Справочник»): overview, pattern pages, case pages, consonants page. */
import type { CaseNo, Gender, NumberKey, Vzor } from '../../domain/types';

const text = {
  title: 'Справочник',
  patternCrumb: (v: Vzor) => `Образец ${v}`,
  patternSub: 'образец склонения',
  casesTitle: 'Падежи',
  casesHint: 'Вопросы, предлоги и глаголы, примеры предложений и где чешский падеж не совпадает с русским.',
  consCardTitle: 'Согласные и выбор образца',
  consCardNote: 'Твёрдые, мягкие и двойственные согласные; y или i; как конечная согласная выбирает образец.',
  chooseLink: 'Как выбрать образец →',
  searchLabel: 'Поиск слова в словаре',
  searchPlaceholder: 'Слово или перевод: stůl, дом, psa…',
  searchBtn: 'Найти',
  searchHint: 'Введите чешское слово (можно без диакритики), русский перевод или любую форму слова — покажем таблицу склонения.',
  searchEmpty: 'В словаре такого слова нет. Попробуйте другое написание или русский перевод.',
  searchError: 'Не удалось загрузить словарь.',
  cheatsheets: 'Шпаргалки',
  chooseTitle: 'Как выбрать образец',
  alterTitle: 'Чередования и варианты',
  hideForms: 'Скрыть формы',
  showForms: 'Показать формы',
  groups: 'Метки совпадающих форм',
  hideHint: 'Самопроверка: вспомните форму и нажмите на клетку, чтобы открыть её.',
  showHint: 'Основа — обычным цветом, окончание — выделено. Одинаковые буквы — совпадающие формы.',
  notes: 'Примечания',
  examples: 'Частые слова этого образца',
  train: 'Тренировать этот образец',
  masteryLabel: (table: number, words: number) => `Освоено: таблица ${table} %, слова ${words} %`,
  mastery: (table: number, words: number) => `таблица ${table} % · слова ${words} %`,
  chooseCaption: 'Выбор образца по роду и концовке',
  chooseCols: ['Род', 'Концовка', 'Образец', 'Примеры'],
  results: 'Найденные слова',
  vzorLink: 'образец',
  irregular: 'исключение',
  only: { sg: 'только ед. ч.', pl: 'только мн. ч.' } as Record<NumberKey, string>,
  wordHint: 'Окончания выделены цветом; несколько вариантов в клетке — допустимы оба.',
};

const genderGroups: { gender: Gender; title: string }[] = [
  { gender: 'ma', title: 'Ma · мужской одушевлённый' },
  { gender: 'mi', title: 'Mi · мужской неодушевлённый' },
  { gender: 'f', title: 'F · женский' },
  { gender: 'n', title: 'N · средний' },
];

/** One short line for each vzor on the list (SPEC §4.6). */
const vzorNote: Record<Vzor, string> = {
  pán: 'твёрдая или двойственная согласная',
  muž: 'мягкая согласная, -tel, -ec, -ář',
  předseda: 'мужской род на -a',
  soudce: 'мужской род на -e',
  hrad: 'твёрдая или двойственная согласная',
  stroj: 'мягкая согласная',
  žena: 'на -a',
  růže: 'на -e / -ě',
  píseň: 'согласная, 2. pád на -e / -ě',
  kost: 'согласная, 2. pád на -i; все на -ost',
  město: 'на -o',
  moře: 'на -e / -ě',
  kuře: 'на -e с наращением -et- / -at-',
  stavení: 'на -í',
};

const chooseRows: [string, string, Vzor, string][] = [
  ['Ma', 'твёрдая или двойственная согласная', 'pán', 'student, doktor, pes, kluk, bratr'],
  ['Ma', 'мягкая согласная; -tel, -ec, -ář, -íř, -eč', 'muž', 'lékař, učitel, otec, cizinec, přítel'],
  ['Ma', '-a', 'předseda', 'kolega, táta, turista'],
  ['Ma', '-e', 'soudce', 'průvodce, zástupce'],
  ['Mi', 'твёрдая или двойственная согласная', 'hrad', 'obchod, stůl, dům, les, vlak'],
  ['Mi', 'мягкая согласная', 'stroj', 'pokoj, čaj, klíč, počítač, měsíc'],
  ['F', '-a', 'žena', 'škola, kniha, Praha, sestra'],
  ['F', '-e / -ě', 'růže', 'ulice, země, práce, kuchyně'],
  ['F', 'согласная, 2. pád на -e / -ě', 'píseň', 'skříň, postel, tramvaj, garáž'],
  ['F', 'согласная, 2. pád на -i', 'kost', 'radost, místnost, věc, řeč'],
  ['N', '-o', 'město', 'auto, okno, kino, pivo'],
  ['N', '-e / -ě', 'moře', 'pole, slunce, letiště'],
  ['N', '-e / -ě, детёныши (наращение)', 'kuře', 'zvíře, kotě, děvče, rajče'],
  ['N', '-í', 'stavení', 'nádraží, náměstí, cvičení'],
];

const chooseTips: string[] = [
  'Сначала род и одушевлённость (они известны вместе со словом), потом концовка начальной формы.',
  'Двойственные согласные (b, f, l, m, p, s, v, z) по умолчанию ведут себя как твёрдые: les, dům → hrad; pes → pán. Исключения запоминаются со словом.',
  'Слова на -l коварны: -tel → muž (učitel); král → muž, но generál, anděl → pán; cíl, pytel, kotel → stroj, но stůl, hotel, kostel → hrad.',
  'Суффиксы -ec, -ář, -íř, -tel, -eč всегда дают мягкий образец.',
  'Мужские на -a и -e (kolega, průvodce) склоняются не как женские.',
  'Женские на согласную: 2. pád на -e → píseň (skříň → skříně), на -i → kost (věc → věci). Все слова на -ost → kost.',
];

const consonantRows: [string, string, string][] = [
  ['Твёрдые', 'h, ch, k, r, d, t, n (+ g)', 'после них пишется y: hy, chy, ky, ry, dy, ty, ny'],
  ['Мягкие', 'ž, š, č, ř, c, j, ď, ť, ň', 'после них пишется i: ži, ši, či, ři, ci, ji'],
  ['Двойственные', 'b, f, l, m, p, s, v, z', 'бывает и i, и y; по умолчанию ведут себя как твёрдые'],
];

/** [title, examples, cases it concerns (shown on those case pages)] */
const alternations: [string, string, CaseNo[]][] = [
  ['Беглое -e-', 'pes → psa, otec → otce, den → dne; sestra → sester, okno → oken', []],
  ['ů → o', 'dům → domu, stůl → stolu, vůz → vozu; kůň → koně', []],
  ['Сокращение гласной', 'vítr → větru, mráz → mrazu, kráva → krav', []],
  ['3. и 6. pád ед. ч. у žena: k→c, h→z, ch→š, r→ř', 'matka → matce, Praha → Praze, střecha → střeše, sestra → sestře', [3, 6]],
  ['-ě после d, t, n, b, p, v, m, f; -e после l, s, z', 'voda → vodě, mapa → mapě, škola → škole, mísa → míse', [3, 6]],
  ['1. pád мн. ч. муж. одуш.: k→c, h→z, ch→š, r→ř', 'kluk → kluci, vrah → vrazi, Čech → Češi, doktor → doktoři', [1]],
  ['6. pád мн. ч. после k, h, ch, g: -ích', 'kluk → o klucích, park → v parcích, břeh → na březích', [6]],
  ['2. pád ед. ч. неодуш. на -a вместо -u (закрытый список)', 'les → lesa, svět → světa, oběd → oběda, život → života, jazyk → jazyka', [2]],
  ['6. pád ед. ч.: -e / -ě или -u', 'v lese, na stole, v obchodě, ve městě; но v parku, na břehu, v hotelu', [6]],
  ['1. pád мн. ч. -ové или -é', 'synové, pánové, kolegové; učitelé, občané, turisté', [1]],
  ['5. pád: -u после k, h, ch; -ře; -če', 'kluk → kluku, Petr → Petře, otec → otče, doktor → doktore', [5]],
  ['Нулевой 2. pád мн. ч.', 'ulice → ulic, přítelkyně → přítelkyň, letiště → letišť', [2]],
  ['Варианты в одной клетке', 'pánovi / pánu, městě / městu, páni / pánové — допустимы оба', []],
];

/** Case pages (/reference/case/…). Czech material comes from CASE_INFO, CASE_PAIRS (stage 0) and the cheat sheets. */
const casePage = {
  crumb: (c: CaseNo) => `${c}. pád`,
  ruName: (ruName: string) => `${ruName[0].toUpperCase()}${ruName.slice(1)} падеж`,
  basics: 'Вопросы и русский падеж',
  questions: 'Вопросы',
  ruCounterpart: 'Русский падеж',
  preps: 'Предлоги',
  examples: 'Примеры',
  examplesHint: (diff: number, total: number) =>
    `${total} предложений с переводом; в ${diff} из них падеж не такой, как в русском.`,
  same: 'Как в русском',
  diff: 'Не как в русском',
  endings: 'Окончания',
  endingsHint: 'Шпаргалки по окончаниям этого падежа; полные таблицы — на страницах образцов.',
  train: (c: CaseNo) => `Тренировать ${c}. pád в предложениях`,
  trainCompare: 'Сравнение с русским: этап 0',
  others: 'Другие падежи',
};

/** One line about the case where the stage texts single it out (learn.stageHow[0]; 5: + the trap of c5-petr). */
const caseNotes: Partial<Record<CaseNo, string>> = {
  5: '5. pád — звательный (обращение: Mami! Pane doktore!). В русском обращение — тот же им. падеж.',
  6: '6. pád употребляется только с предлогами (o, v, na, po, při).',
};

/** Prepositions by case, as listed in the stage 5 description (learn.stageHow[5]). */
const casePreps: Partial<Record<CaseNo, string>> = {
  2: 'bez, do, od, z, u, kromě',
  3: 'k, díky, proti',
  4: 'pro, přes, na (куда?), za',
  6: 'o, v, na (где?), po, při',
  7: 's, před, za, nad, pod, mezi',
};

/** Consonants page (/reference/consonants/). */
const consPage = {
  crumb: 'Согласные',
  title: 'Твёрдые, мягкие и двойственные согласные',
  groups: 'Три группы согласных',
  groupCols: ['Группа', 'Буквы', 'Что пишется после них'],
  pick: 'Как конечная согласная выбирает образец',
  train: 'Тренировать согласные и выбор образца',
};

export const reference = {
  ...text, genderGroups, vzorNote, chooseRows, chooseTips, consonantRows, alternations, casePage, caseNotes, casePreps, consPage,
};
