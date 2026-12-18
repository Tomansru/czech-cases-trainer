/**
 * Vocabulary size («Ядро / Расширенный / Весь»): filter by `Noun.tier`;
 * nouns without a tier fall back to rank buckets (≤ 1000 → 1, ≤ 3500 → 2, else 3).
 */
import type { Noun } from './types';

export type VocabSize = 'core' | 'extended' | 'all';

export const TIER_RANK_LIMITS = { 1: 1000, 2: 3500 } as const;

export function nounTier(n: Pick<Noun, 'tier' | 'rank'>): 1 | 2 | 3 {
  if (n.tier === 1 || n.tier === 2 || n.tier === 3) return n.tier;
  if (n.rank <= TIER_RANK_LIMITS[1]) return 1;
  if (n.rank <= TIER_RANK_LIMITS[2]) return 2;
  return 3;
}

/** Highest tier allowed by a vocabulary size (0 = no limit). */
export function maxTierFor(v: VocabSize | undefined): 0 | 1 | 2 {
  return v === 'core' ? 1 : v === 'extended' ? 2 : 0;
}

export function fitsTier(n: Pick<Noun, 'tier' | 'rank'>, maxTier: number | undefined): boolean {
  return !maxTier || nounTier(n) <= maxTier;
}
