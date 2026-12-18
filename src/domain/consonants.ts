/** Consonant classes and the naive vzor choice (SPEC §4.6). */
import type { ConsonantType, Gender, Vzor } from './types';

export const HARD = ['h', 'ch', 'k', 'r', 'd', 't', 'n', 'g'] as const;
export const SOFT = ['ž', 'š', 'č', 'ř', 'c', 'j', 'ď', 'ť', 'ň'] as const;
export const AMBIGUOUS = ['b', 'f', 'l', 'm', 'p', 's', 'v', 'z'] as const;

/** All letters trained in E1.1 (25: the 24 of the table + g from loanwords). */
export const ALL_CONSONANTS: readonly string[] = [...HARD, ...SOFT, ...AMBIGUOUS];

export const CONSONANT_LABEL: Record<ConsonantType, string> = {
  hard: 'твёрдая',
  soft: 'мягкая',
  ambiguous: 'двойственная',
};

const CONSONANT_ACC: Record<ConsonantType, string> = {
  hard: 'твёрдую',
  soft: 'мягкую',
  ambiguous: 'двойственную',
};

export const CONSONANT_MNEMONIC: Record<ConsonantType, string> = {
  hard: 'Твёрдые: h, ch, k, r, d, t, n (+ g) — после них пишется y: hy, chy, ky, ry, dy, ty, ny.',
  soft: 'Мягкие: ž, š, č, ř, c, j, ď, ť, ň — после них пишется i: ži, ši, či, ři, ci, ji.',
  ambiguous: 'Двойственные: b, f, l, m, p, s, v, z — после них бывает и i, и y (vyjmenovaná slova).',
};

export function consonantType(letter: string): ConsonantType | null {
  const l = letter.toLocaleLowerCase('cs');
  if ((HARD as readonly string[]).includes(l)) return 'hard';
  if ((SOFT as readonly string[]).includes(l)) return 'soft';
  if ((AMBIGUOUS as readonly string[]).includes(l)) return 'ambiguous';
  return null;
}

const VOWELS = 'aáeéěiíoóuúůyý';

export function isVowel(ch: string): boolean {
  return ch.length === 1 && VOWELS.includes(ch.toLocaleLowerCase('cs'));
}

/** Final consonant of a lemma ("ch" counts as one letter); null if the word ends in a vowel. */
export function finalConsonant(lemma: string): string | null {
  const w = lemma.toLocaleLowerCase('cs');
  if (w.endsWith('ch')) return 'ch';
  const last = w.slice(-1);
  if (!last || isVowel(last)) return null;
  return consonantType(last) ? last : null;
}

/**
 * The NAIVE rule a learner applies: gender + ending (+ type of final consonant).
 * Words where expectedVzor ≠ noun.vzor are the "traps" (E1.5, stage 6).
 */
export function expectedVzor(gender: Gender, lemma: string): Vzor | null {
  const w = lemma.toLocaleLowerCase('cs');
  const last = w.slice(-1);
  const fc = finalConsonant(w);
  const type = fc ? consonantType(fc) : null;
  switch (gender) {
    case 'ma':
      if (last === 'a') return 'předseda';
      if (last === 'e' || last === 'ě') return 'soudce';
      if (type === 'soft') return 'muž';
      if (type) return 'pán';
      return null;
    case 'mi':
      if (type === 'soft') return 'stroj';
      if (type) return 'hrad';
      return null;
    case 'f':
      if (last === 'a') return 'žena';
      if (last === 'e' || last === 'ě') return 'růže';
      if (w.endsWith('ost')) return 'kost';
      if (type) return 'píseň';
      return null;
    case 'n':
      if (last === 'o') return 'město';
      if (last === 'e' || last === 'ě') return 'moře';
      if (last === 'í') return 'stavení';
      if (w.endsWith('um')) return 'město';
      return null;
  }
}

/** Short Russian explanation of the vzor choice for feedback, e.g. «stůl — Mi, кончается на двойственную l → hrad». */
export function explainVzorChoice(lemma: string, gender: Gender, vzor: Vzor, gen?: string): string {
  const naive = expectedVzor(gender, lemma);
  const fc = finalConsonant(lemma);
  const type = fc ? consonantType(fc) : null;
  const g = { ma: 'Ma', mi: 'Mi', f: 'F', n: 'N' }[gender];
  let why: string;
  if (fc && type) {
    why = `${lemma} — ${g}, кончается на ${CONSONANT_ACC[type]} ${fc}`;
  } else {
    why = `${lemma} — ${g}, кончается на -${lemma.slice(-1)}`;
  }
  const check = gen ? ` Проверка по 2. pádu: ${gen}.` : '';
  if (naive === vzor) return `${why} → ${vzor}.${check}`;
  if (gender === 'f' && (vzor === 'kost' || vzor === 'píseň')) {
    return `${why}. Женские на согласную: píseň или kost по концовке не определить — проверка по 2. pádu (-e/-ě → píseň, -i → kost) → ${vzor}.${check}`;
  }
  if (gender === 'n' && vzor === 'kuře') {
    return `${why}. Средние на -e: kuře — детёныши и некоторые другие слова с наращением -et-/-at- → ${vzor}.${check}`;
  }
  const exc = naive ? `, по наивному правилу было бы ${naive}, но это исключение` : ', это исключение';
  return `${why}${exc} → ${vzor}. Такие слова запоминаются.${check}`;
}
