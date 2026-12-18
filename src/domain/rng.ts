/**
 * Deterministic RNG (mulberry32). The domain never calls Math.random():
 * every generator receives an `Rng` parameter.
 */
export type Rng = () => number;

/** Serializable RNG: `state` can be stored in the session and restored. */
export interface SeededRng {
  next: Rng;
  getState(): number;
}

export function mulberry32(seed: number): SeededRng {
  let a = seed >>> 0;
  const next: Rng = () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
  return { next, getState: () => a };
}

export function createRng(seed: number): Rng {
  return mulberry32(seed).next;
}

export function randInt(rng: Rng, minIncl: number, maxIncl: number): number {
  return minIncl + Math.floor(rng() * (maxIncl - minIncl + 1));
}

export function pick<T>(rng: Rng, items: readonly T[]): T {
  if (items.length === 0) throw new Error('pick from empty list');
  return items[Math.floor(rng() * items.length)];
}

export function shuffle<T>(rng: Rng, items: readonly T[]): T[] {
  const a = items.slice();
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}

/** Roulette-wheel choice. Items with weight <= 0 are never chosen unless all are <= 0 (then uniform). */
export function weightedPick<T>(rng: Rng, items: readonly T[], weight: (t: T) => number): T {
  if (items.length === 0) throw new Error('weightedPick from empty list');
  const ws = items.map((t) => Math.max(0, weight(t)));
  const total = ws.reduce((s, w) => s + w, 0);
  if (total <= 0) return pick(rng, items);
  let r = rng() * total;
  for (let i = 0; i < items.length; i++) {
    r -= ws[i];
    if (r < 0 && ws[i] > 0) return items[i];
  }
  for (let i = items.length - 1; i >= 0; i--) if (ws[i] > 0) return items[i];
  return items[items.length - 1];
}

export function chance(rng: Rng, p: number): boolean {
  return rng() < p;
}
