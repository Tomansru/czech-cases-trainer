/** Example words of each pattern (reference pages), computed at build time from nouns.json — see scripts/build/vzorExamples.ts. */
import type { Vzor } from '../domain/types';

export interface VzorExample {
  id: string;
  lemma: string;
  ru: string;
}

declare const __VZOR_EXAMPLES__: Partial<Record<Vzor, VzorExample[]>>;

export const vzorExamples = (v: Vzor): VzorExample[] => __VZOR_EXAMPLES__[v] ?? [];
