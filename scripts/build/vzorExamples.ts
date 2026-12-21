/**
 * Example words of each pattern for the reference pages, computed at build time from public/data/nouns.json
 * and injected into the bundle as the constant `__VZOR_EXAMPLES__` (vite.config.ts → src/data/vzorExamples.ts).
 * Being part of the bundle, the list is the same in the prerendered HTML and in the browser.
 */
import { readFileSync } from 'node:fs';

/** How many example words a pattern page shows. */
const PER_VZOR = 12;

interface RawNoun {
  id?: string;
  lemma: string;
  vzor: string;
  ru?: string;
  rank?: number;
  tier?: number;
  irregular?: boolean;
}

export interface VzorExample {
  id: string;
  lemma: string;
  ru: string;
}

/** The most frequent regular core (tier 1) nouns of every pattern, by rank. */
export function readVzorExamples(nounsPath: string): Record<string, VzorExample[]> {
  const nouns = JSON.parse(readFileSync(nounsPath, 'utf8')) as RawNoun[];
  const out: Record<string, VzorExample[]> = {};
  const sorted = nouns
    .filter((n) => n.tier === 1 && !n.irregular)
    .sort((a, b) => (a.rank ?? Infinity) - (b.rank ?? Infinity));
  for (const n of sorted) {
    const list = (out[n.vzor] ??= []);
    if (list.length < PER_VZOR) list.push({ id: n.id || n.lemma, lemma: n.lemma, ru: n.ru ?? '' });
  }
  return out;
}
