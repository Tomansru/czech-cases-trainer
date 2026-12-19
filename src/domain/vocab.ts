/** Vocabulary size («Ядро / Расширенный / Весь»): a filter by `Noun.tier`. */
export type VocabSize = 'core' | 'extended' | 'all';

/** Highest tier allowed by a vocabulary size (0 = no limit). */
export function maxTierFor(v: VocabSize): 0 | 1 | 2 {
  return v === 'core' ? 1 : v === 'extended' ? 2 : 0;
}
