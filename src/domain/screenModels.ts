/** View-model helpers for the reference, statistics and settings screens (pure, no DOM). */
import type { Dictionary } from './dictionary';
import type { CaseNo, Forms, Layer, Noun, NumberKey, Progress, UnitState, Vzor } from './types';
import { CASES, NUMBERS, VZORY, unitKey } from './cases';
import { dayKey } from './dates';
import { stripDiacritics } from './normalize';
import { isMastered, MASTERED_BOX } from './srs';
import { simpleMastered, vzorUnitKeys } from './mastery';

// ---------------------------------------------------------------- reference

const fold = (s: string) => stripDiacritics(s.toLocaleLowerCase('cs')).trim();

/**
 * Dictionary search by lemma, Russian translation or an inflected form (diacritics-insensitive).
 * Order: exact lemma, lemma prefix, exact form, Russian word, substring; ties by frequency rank.
 */
export function searchNouns(dict: Pick<Dictionary, 'nouns'>, query: string, limit = 12): Noun[] {
  const q = fold(query);
  if (!q) return [];
  const scored: { n: Noun; s: number }[] = [];
  for (const n of dict.nouns) {
    const l = fold(n.lemma);
    const ruWords = n.ru
      .toLocaleLowerCase('ru')
      .split(/[\s,;()/]+/)
      .filter(Boolean);
    let s = 0;
    if (l === q) s = 1;
    else if (l.startsWith(q)) s = 2;
    else if (ruWords.includes(q.replace(/ё/g, 'е')) || ruWords.includes(q)) s = 3;
    else if (ruWords.some((w) => w.startsWith(q))) s = 4;
    else if (q.length >= 3 && l.includes(q)) s = 6;
    else if (q.length >= 3 && hasForm(n, q)) s = 5;
    if (s) scored.push({ n, s });
  }
  scored.sort((a, b) => a.s - b.s || a.n.rank - b.n.rank);
  return scored.slice(0, limit).map((x) => x.n);
}

function hasForm(n: Noun, q: string): boolean {
  for (const num of NUMBERS) for (const cell of n.forms[num]) for (const f of cell) if (fold(f) === q) return true;
  return false;
}

/**
 * Letters marking cells whose main form coincides with another cell (SPEC §4.5 "метки совпадающих форм").
 * Result: tags[number][caseIndex] = 'a' | 'b' | … | null.
 */
export function coincidenceTags(forms: Forms): Record<NumberKey, (string | null)[]> {
  const count = new Map<string, number>();
  for (const n of NUMBERS) for (const c of forms[n]) if (c[0]) count.set(c[0], (count.get(c[0]) ?? 0) + 1);
  const letters = new Map<string, string>();
  const out: Record<NumberKey, (string | null)[]> = { sg: [], pl: [] };
  for (const n of NUMBERS) {
    for (const c of forms[n]) {
      const f = c[0];
      if (!f || (count.get(f) ?? 0) < 2) {
        out[n].push(null);
        continue;
      }
      if (!letters.has(f)) letters.set(f, 'abcdefghijklmnopqrstuvwxyz'[letters.size] ?? '*');
      out[n].push(letters.get(f)!);
    }
  }
  return out;
}

// ---------------------------------------------------------------- statistics

export type StatsLayer = 'pattern' | 'apply';

export interface HeatCell {
  vzor: Vzor;
  case: CaseNo;
  number: NumberKey;
  key: string;
  box: number;
  seen: number;
  correct: number;
  wrong: number;
  /** 0..1, null if never seen */
  accuracy: number | null;
  due: number;
  unit: UnitState | undefined;
}

export function heatCell(p: Progress, layer: StatsLayer, vzor: Vzor, c: CaseNo, n: NumberKey): HeatCell {
  const key = unitKey(vzor, c, n);
  const u = p.units[layer][key];
  const seen = u?.seen ?? 0;
  return {
    vzor, case: c, number: n, key, unit: u,
    box: u?.box ?? 0,
    seen,
    correct: u?.correct ?? 0,
    wrong: u?.wrong ?? 0,
    accuracy: seen ? (u!.correct / seen) : null,
    due: u?.due ?? 0,
  };
}

/** Days until the next review: <= 0 means "today / overdue"; null if the cell was never answered. */
export function daysUntilDue(cell: HeatCell, today: number): number | null {
  if (!cell.unit || cell.unit.seen === 0) return null;
  return cell.due - today;
}

export interface Ratio {
  seen: number;
  correct: number;
  /** 0..1 or null if nothing seen */
  accuracy: number | null;
}

const ratio = (seen: number, correct: number): Ratio => ({ seen, correct, accuracy: seen ? correct / seen : null });

/** Case-recognition accuracy per (case, number) from the `recog` layer (keys "3|sg"). */
export function recogByCell(p: Progress): { case: CaseNo; number: NumberKey; r: Ratio }[] {
  const out: { case: CaseNo; number: NumberKey; r: Ratio }[] = [];
  for (const c of CASES) {
    for (const n of NUMBERS) {
      const u = p.units.recog[`${c}|${n}`];
      out.push({ case: c, number: n, r: ratio(u?.seen ?? 0, u?.correct ?? 0) });
    }
  }
  return out;
}

/** Vzor-choice accuracy per vzor (`vzorPick` layer, key = vzor). */
export function vzorPickByVzor(p: Progress): { vzor: Vzor; r: Ratio }[] {
  return VZORY.map((v) => {
    const u = p.units.vzorPick[v];
    return { vzor: v, r: ratio(u?.seen ?? 0, u?.correct ?? 0) };
  });
}

/** Most frequent vzor confusions: expected → chosen. */
export function topConfusions(p: Progress, limit = 5): { expected: string; chosen: string; count: number }[] {
  const rows: { expected: string; chosen: string; count: number }[] = [];
  for (const [expected, row] of Object.entries(p.confusion)) {
    for (const [chosen, count] of Object.entries(row)) rows.push({ expected, chosen, count });
  }
  return rows.sort((a, b) => b.count - a.count).slice(0, limit);
}

/** Triggers with the highest error share (at least `minSeen` answers). Key looks like "prep:bez". */
export function hardTriggers(p: Progress, limit = 5, minSeen = 3): { key: string; kind: string; name: string; seen: number; wrongShare: number }[] {
  return Object.entries(p.triggers)
    .filter(([, t]) => t.seen >= minSeen && t.wrong > 0)
    .map(([key, t]) => {
      const i = key.indexOf(':');
      return { key, kind: i < 0 ? '' : key.slice(0, i), name: i < 0 ? key : key.slice(i + 1), seen: t.seen, wrongShare: t.wrong / t.seen };
    })
    .sort((a, b) => b.wrongShare - a.wrongShare || b.seen - a.seen)
    .slice(0, limit);
}

/** Worst words (by number of mistakes), ids only. */
export function hardWordIds(p: Progress, limit = 12): { id: string; wrong: number }[] {
  return Object.entries(p.hardWords)
    .map(([id, h]) => ({ id, wrong: h.wrong }))
    .sort((a, b) => b.wrong - a.wrong || a.id.localeCompare(b.id, 'cs'))
    .slice(0, limit);
}

export interface DayBar {
  key: string;
  answers: number;
  correct: number;
}

/** Last `n` days ending with `today` (oldest first); days without answers have zeros. */
export function activityDays(p: Progress, today: number, n = 30): DayBar[] {
  const out: DayBar[] = [];
  for (let i = n - 1; i >= 0; i--) {
    const key = dayKey(today - i);
    const d = p.days[key];
    out.push({ key, answers: d?.answers ?? 0, correct: d?.correct ?? 0 });
  }
  return out;
}

/** Average answer time (ms) over all recorded days, 0 if none. */
export function averageAnswerMs(p: Progress): number {
  let ms = 0;
  let n = 0;
  for (const d of Object.values(p.days)) {
    ms += d.ms;
    n += d.answers;
  }
  return n ? ms / n : 0;
}

/** True when there is nothing to show: no answers and no units in any layer. */
export function isProgressEmpty(p: Progress): boolean {
  const anyUnit = (['pattern', 'apply', 'recog', 'vzorPick'] as Layer[]).some((l) => Object.keys(p.units[l]).length > 0);
  return !anyUnit && Object.keys(p.simple).length === 0 && Object.keys(p.days).length === 0;
}

const mean = (xs: number[]) => (xs.length ? xs.reduce((a, b) => a + b, 0) / xs.length : 0);

/** Partial credit for stage 0/1 simple exercises: correct among the last 20, capped at 18 → 1. */
function simpleShare(p: Progress, keys: string[]): number {
  return mean(
    keys.map((k) => {
      if (simpleMastered(p, k)) return 1;
      const s = p.simple[k];
      return s ? Math.min(1, s.recent.filter(Boolean).length / 18) : 0;
    }),
  );
}

const share = (p: Progress, layer: Layer, keys: string[], min: number) =>
  keys.length ? keys.filter((k) => (p.units[layer][k]?.box ?? 0) >= min).length / keys.length : 0;

/**
 * Mastery (0..1) of each of the 7 stages.
 * 0, 1: simple exercises (≥ 18 of the last 20); 2: pattern cells box ≥ 4; 3: word (apply) cells box ≥ 4;
 * 4: apply cells in box 5; 5: recognition cells (14) box ≥ 4; 6: recognition cells box 5.
 */
export function stageMastery(p: Progress): number[] {
  const allVzorKeys = VZORY.flatMap(vzorUnitKeys);
  const recogKeys = CASES.flatMap((c) => NUMBERS.map((n) => `${c}|${n}`));
  const pairs = ['hrad-stroj', 'pán-muž', 'píseň-kost'].map((x) => `E1.3:${x}`);
  return [
    simpleShare(p, ['E0.1', 'E0.2', 'E0.3']),
    simpleShare(p, ['E1.1', 'E1.2', ...pairs, 'E1.4']),
    share(p, 'pattern', allVzorKeys, MASTERED_BOX),
    share(p, 'apply', allVzorKeys, MASTERED_BOX),
    share(p, 'apply', allVzorKeys, 5),
    share(p, 'recog', recogKeys, MASTERED_BOX),
    share(p, 'recog', recogKeys, 5),
  ];
}

/** Share of the 196 cells of a layer mastered (box ≥ 4). */
export function layerMastery(p: Progress, layer: StatsLayer): number {
  const keys = VZORY.flatMap(vzorUnitKeys);
  return keys.filter((k) => isMastered(p.units[layer][k])).length / keys.length;
}
