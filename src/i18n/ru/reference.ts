/** Reference screen («Справочник»). */
import type { Gender, NumberKey, Vzor } from '../../domain/types';

const text = {
  title: 'Справочник',
  back: '← Справочник',
  searchLabel: 'Поиск слова в словаре',
  searchPlaceholder: 'Слово или перевод: stůl, дом, psa…',
  searchBtn: 'Найти',
  searchHint: 'Введите чешское слово (можно без диакритики), русский перевод или любую форму слова — покажем таблицу склонения.',
  searchEmpty: 'В словаре такого слова нет. Попробуйте другое написание или русский перевод.',
  searchError: 'Не удалось загрузить словарь.',
  cheatsheets: 'Шпаргалки',
  chooseTitle: 'Как выбрать образец',
  alterTitle: 'Чередования и варианты',
  consTitle: 'Типы согласных',
  hideForms: 'Скрыть формы',
  showForms: 'Показать формы',
  groups: 'Метки совпадающих форм',
  hideHint: 'Самопроверка: вспомните форму и нажмите на клетку, чтобы открыть её.',
  showHint: 'Основа — обычным цветом, окончание — выделено. Одинаковые буквы — совпадающие формы.',
  notes: 'Примечания',
  examples: 'Частые слова этого образца',
  train: 'Тренировать этот образец',
  notFound: 'Такого образца нет.',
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

const alternations: [string, string][] = [
  ['Беглое -e-', 'pes → psa, otec → otce, den → dne; sestra → sester, okno → oken'],
  ['ů → o', 'dům → domu, stůl → stolu, vůz → vozu; kůň → koně'],
  ['Сокращение гласной', 'vítr → větru, mráz → mrazu, kráva → krav'],
  ['3. и 6. pád ед. ч. у žena: k→c, h→z, ch→š, r→ř', 'matka → matce, Praha → Praze, střecha → střeše, sestra → sestře'],
  ['-ě после d, t, n, b, p, v, m, f; -e после l, s, z', 'voda → vodě, mapa → mapě, škola → škole, mísa → míse'],
  ['1. pád мн. ч. муж. одуш.: k→c, h→z, ch→š, r→ř', 'kluk → kluci, vrah → vrazi, Čech → Češi, doktor → doktoři'],
  ['6. pád мн. ч. после k, h, ch, g: -ích', 'kluk → o klucích, park → v parcích, břeh → na březích'],
  ['2. pád ед. ч. неодуш. на -a вместо -u (закрытый список)', 'les → lesa, svět → světa, oběd → oběda, život → života, jazyk → jazyka'],
  ['6. pád ед. ч.: -e / -ě или -u', 'v lese, na stole, v obchodě, ve městě; но v parku, na břehu, v hotelu'],
  ['1. pád мн. ч. -ové или -é', 'synové, pánové, kolegové; učitelé, občané, turisté'],
  ['5. pád: -u после k, h, ch; -ře; -če', 'kluk → kluku, Petr → Petře, otec → otče, doktor → doktore'],
  ['Нулевой 2. pád мн. ч.', 'ulice → ulic, přítelkyně → přítelkyň, letiště → letišť'],
  ['Варианты в одной клетке', 'pánovi / pánu, městě / městu, páni / pánové — допустимы оба'],
];

export const reference = { ...text, genderGroups, vzorNote, chooseRows, chooseTips, consonantRows, alternations };
