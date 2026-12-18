/** Stage 0 (E0.3): Russian sentences with a highlighted word → which Czech case (SPEC §7.0). */
import type { CaseNo } from '../types';

export interface Stage0Phrase {
  /** Russian sentence; the highlighted word is wrapped in ** ** */
  ru: string;
  /** Czech equivalent shown in feedback */
  cs: string;
  case: CaseNo;
  /** set when Czech government differs from Russian */
  trap?: string;
}

export const STAGE0_PHRASES: Stage0Phrase[] = [
  // 1
  { ru: '**Студент** читает книгу.', cs: 'Student čte knihu.', case: 1 },
  { ru: 'Это мой **брат**.', cs: 'To je můj bratr.', case: 1 },
  { ru: 'Где **вокзал**?', cs: 'Kde je nádraží?', case: 1 },
  { ru: 'Здесь живёт **врач**.', cs: 'Tady bydlí lékař.', case: 1 },
  // 2
  { ru: 'Это машина **брата**.', cs: 'To je auto bratra.', case: 2 },
  { ru: 'Я живу у **бабушки**.', cs: 'Bydlím u babičky.', case: 2 },
  { ru: 'Здесь пять **студентов**.', cs: 'Je tady pět studentů.', case: 2 },
  { ru: 'Я иду в **школу**.', cs: 'Jdu do školy.', case: 2, trap: 'По-русски «в школу» — вин. падеж, по-чешски do + 2. pád.' },
  // 3
  { ru: 'Я иду к **врачу**.', cs: 'Jdu k lékaři.', case: 3 },
  { ru: 'Я помогаю **маме**.', cs: 'Pomáhám mámě.', case: 3 },
  { ru: 'Я пишу письмо **другу**.', cs: 'Píšu dopis kamarádovi.', case: 3 },
  { ru: 'Я не понимаю **учителя**.', cs: 'Nerozumím učiteli.', case: 3, trap: 'Понимать кого (вин.), но rozumět komu — 3. pád.' },
  // 4
  { ru: 'Я вижу **дом**.', cs: 'Vidím dům.', case: 4 },
  { ru: 'Я жду **автобус**.', cs: 'Čekám na autobus.', case: 4 },
  { ru: 'Это подарок для **мамы**.', cs: 'To je dárek pro mámu.', case: 4, trap: '«Для» + род. падеж, но pro всегда + 4. pád.' },
  { ru: 'У меня нет **машины**.', cs: 'Nemám auto.', case: 4, trap: 'По-русски «нет машины» — род. падеж; по-чешски Nemám auto — 4. pád.' },
  // 5
  { ru: '**Мама**, иди сюда!', cs: 'Mámo, pojď sem!', case: 5 },
  { ru: 'Здравствуйте, пан **доктор**!', cs: 'Dobrý den, pane doktore!', case: 5 },
  { ru: '**Петр**, где ты?', cs: 'Petře, kde jsi?', case: 5 },
  { ru: 'Спасибо, **друг**!', cs: 'Díky, kamaráde!', case: 5 },
  // 6
  { ru: 'Мы говорим о **фильме**.', cs: 'Mluvíme o filmu.', case: 6 },
  { ru: 'Я живу в **Праге**.', cs: 'Bydlím v Praze.', case: 6 },
  { ru: 'Книга на **столе**.', cs: 'Kniha je na stole.', case: 6 },
  { ru: 'После **обеда** мы пойдём домой.', cs: 'Po obědě půjdeme domů.', case: 6, trap: '«После» + род. падеж, но po + 6. pád.' },
  // 7
  { ru: 'Я иду с **сестрой**.', cs: 'Jdu se sestrou.', case: 7 },
  { ru: 'Брат хочет быть **врачом**.', cs: 'Bratr chce být lékařem.', case: 7 },
  { ru: 'Машина стоит перед **домом**.', cs: 'Auto stojí před domem.', case: 7 },
  { ru: 'Я еду на **автобусе**.', cs: 'Jedu autobusem.', case: 7, trap: '«На автобусе» — предл. с предлогом, но jedu autobusem — 7. pád без предлога.' },
];

/** Example per case for the stage-0 intro and feedback. */
export const CASE_EXAMPLES: Record<CaseNo, string> = {
  1: 'To je pán — 1. pád — кто? что?',
  2: 'Bez pána — 2. pád — кого? чего?',
  3: 'K pánovi — 3. pád — кому? чему?',
  4: 'Vidím pána — 4. pád — вижу кого?',
  5: 'Pane! — 5. pád — обращение',
  6: 'O pánovi — 6. pád — о ком? о чём?',
  7: 'S pánem — 7. pád — кем? чем?',
};
