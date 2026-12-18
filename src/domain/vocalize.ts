/** Vocalization of prepositions v/k/s/z (SPEC §4.8, §5.3.5). A heuristic; fix exceptions via prepOverrides. */
import { isVowel } from './consonants';

export type VocPrep = 'v' | 'k' | 's' | 'z';

const SIBILANTS = ['s', 'z', 'š', 'ž'];

interface Rule {
  /** next word starts with one of these letters → vocalize */
  letters: string[];
  /** s/z/š/ž + consonant → vocalize */
  sibilantCluster: boolean;
  /** next word starts with one of these sequences → vocalize */
  clusters: string[];
}

const RULES: Record<VocPrep, Rule> = {
  v: {
    letters: ['v', 'f'],
    sibilantCluster: true,
    clusters: ['tř', 'čt', 'dv', 'dn', 'dř', 'hř', 'hv', 'mě', 'ml', 'ms', 'lh', 'lv', 'jm', 'sn', 'tm'],
  },
  k: {
    letters: ['k', 'g'],
    sibilantCluster: true,
    clusters: ['ps', 'dv', 'dn', 'vš', 'vz', 'mn', 'lv', 'hř'],
  },
  s: {
    letters: ['s', 'z', 'š', 'ž'],
    sibilantCluster: false,
    clusters: ['ps', 'mn', 'dv', 'lv', 'vš', 'vz', 'čt', 'ct', 'rt'],
  },
  z: {
    letters: ['z', 's', 'š', 'ž'],
    sibilantCluster: false,
    clusters: ['ps', 'dv', 'dn', 'dř', 'tř', 'lv', 'hř', 'vs', 'vš', 'vz', 'ms', 'mn'],
  },
};

/** First letter of a word, treating "ch" as one letter. */
function firstLetter(w: string): string {
  return w.startsWith('ch') ? 'ch' : w.charAt(0);
}

export function vocalize(prep: VocPrep, nextWord: string, overrides: Record<string, string> = {}): string {
  const w = nextWord.toLocaleLowerCase('cs').replace(/^[^\p{L}]+/u, '');
  const ov = overrides[`${prep}|${w}`];
  if (ov) return ov;
  if (!w) return prep;
  const r = RULES[prep];
  const f = firstLetter(w);
  if (r.letters.includes(f)) return prep + 'e';
  if (r.sibilantCluster && SIBILANTS.includes(f)) {
    const second = w.slice(f.length);
    const s = firstLetter(second);
    if (s && !isVowel(s.charAt(0))) return prep + 'e';
  }
  if (r.clusters.some((c) => w.startsWith(c))) return prep + 'e';
  return prep;
}

export function isVocPrep(x: string): x is VocPrep {
  return x === 'v' || x === 'k' || x === 's' || x === 'z';
}
