/** Dictionary validation and in-memory indices (SPEC §5.1). */
import type { Noun, NumberKey, Vzor } from './types';
import { VZORY, isGender, isVzor } from './cases';

const KNOWN_TAGS = [
  'abstract', 'person', 'object', 'profession', 'event', 'body', 'nature', 'place', 'animal', 'food',
  'document', 'tool', 'building', 'institution', 'material', 'geo', 'clothing', 'time', 'vehicle', 'name',
  'family', 'room', 'furniture', 'drink',
] as const;

export interface Dictionary {
  nouns: Noun[];
  byId: Map<string, Noun>;
  /** lemma → nouns (homonyms share a lemma) */
  byLemma: Map<string, Noun[]>;
  byVzor: Record<Vzor, Noun[]>;
  warnings: string[];
}

function isCaseForms(x: unknown): x is string[][] {
  return Array.isArray(x) && x.length === 7 && x.every((c) => Array.isArray(c) && c.every((v) => typeof v === 'string' && v.length > 0));
}

/** Returns an error string, or null if the record is usable. */
function validateNoun(raw: unknown): string | null {
  if (!raw || typeof raw !== 'object') return 'not an object';
  const r = raw as Record<string, unknown>;
  if (typeof r.lemma !== 'string' || !r.lemma.trim()) return 'empty lemma';
  if (!isGender(r.gender)) return `unknown gender ${String(r.gender)}`;
  if (!isVzor(r.vzor)) return `unknown vzor ${String(r.vzor)}`;
  const f = r.forms as Record<string, unknown> | undefined;
  if (!f || !isCaseForms(f.sg) || !isCaseForms(f.pl)) return 'forms must be {sg, pl} with 7 cells each';
  const hasSg = (f.sg as string[][]).some((c) => c.length);
  const hasPl = (f.pl as string[][]).some((c) => c.length);
  if (!hasSg && !hasPl) return 'no forms';
  if (!Array.isArray(r.tags)) return 'tags must be an array';
  if (r.only !== undefined && r.only !== 'sg' && r.only !== 'pl') return `bad only ${String(r.only)}`;
  if (r.locPrep !== undefined && r.locPrep !== 'v' && r.locPrep !== 'na') return `bad locPrep ${String(r.locPrep)}`;
  if (r.tier !== 1 && r.tier !== 2 && r.tier !== 3) return `bad tier ${String(r.tier)}`;
  return null;
}

export function buildDictionary(raw: unknown): Dictionary {
  const warnings: string[] = Array.isArray(raw) ? [] : ['nouns file must be an array'];
  const list: unknown[] = Array.isArray(raw) ? raw : [];
  const nouns: Noun[] = [];
  const ids = new Set<string>();
  const known = new Set<string>(KNOWN_TAGS);
  list.forEach((r, i) => {
    const err = validateNoun(r);
    const rr = r as Partial<Noun>;
    if (err) {
      warnings.push(`noun #${i} (${rr?.lemma ?? '?'}): ${err} — skipped`);
      return;
    }
    let id = typeof rr.id === 'string' && rr.id ? rr.id : rr.lemma!;
    if (ids.has(id)) {
      warnings.push(`noun ${id}: duplicate id — renamed`);
      id = `${id}#${i}`;
    }
    ids.add(id);
    const unknownTags = rr.tags!.filter((t) => !known.has(t));
    if (unknownTags.length) warnings.push(`noun ${id}: unknown tags ${unknownTags.join(', ')} (kept)`);
    const only: NumberKey | undefined =
      rr.only ?? (!rr.forms!.sg.some((c) => c.length) ? 'pl' : !rr.forms!.pl.some((c) => c.length) ? 'sg' : undefined);
    nouns.push({
      id,
      lemma: rr.lemma!,
      gender: rr.gender!,
      vzor: rr.vzor!,
      forms: rr.forms!,
      ru: typeof rr.ru === 'string' ? rr.ru : '',
      tags: rr.tags!,
      rank: typeof rr.rank === 'number' && Number.isFinite(rr.rank) ? rr.rank : 999_999,
      irregular: !!rr.irregular,
      tier: rr.tier!,
      ...(rr.alt ? { alt: true } : {}),
      ...(only ? { only } : {}),
      ...(rr.locPrep ? { locPrep: rr.locPrep } : {}),
      ...(rr.note ? { note: rr.note } : {}),
      ...(Array.isArray(rr.sets) && rr.sets.length ? { sets: rr.sets.filter((x) => typeof x === 'string') } : {}),
    });
  });
  return indexNouns(nouns, warnings);
}

export function indexNouns(nouns: Noun[], warnings: string[] = []): Dictionary {
  const byId = new Map<string, Noun>();
  const byLemma = new Map<string, Noun[]>();
  const byVzor = Object.fromEntries(VZORY.map((v) => [v, [] as Noun[]])) as unknown as Record<Vzor, Noun[]>;
  for (const n of nouns) {
    byId.set(n.id, n);
    const l = byLemma.get(n.lemma);
    if (l) l.push(n);
    else byLemma.set(n.lemma, [n]);
    byVzor[n.vzor].push(n);
  }
  return { nouns, byId, byLemma, byVzor, warnings };
}
