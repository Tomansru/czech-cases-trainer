/**
 * Lazy loading of the dictionary and templates (SPEC §14.1): promise singletons fetched
 * relative to the site base; fall back to *.sample.json when the real file is absent.
 */
import { buildDictionary, type Dictionary } from '../domain/dictionary';
import { buildTemplateSet, type TemplateSet } from '../domain/templates';
import type { TemplatesFile } from '../domain/types';

const BASE = import.meta.env.BASE_URL;

async function fetchJson(path: string): Promise<unknown> {
  const res = await fetch(`${BASE}${path}`);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  const text = await res.text();
  // dev servers may answer unknown paths with index.html
  if (text.trimStart().startsWith('<')) throw new Error(`${path}: not JSON`);
  return JSON.parse(text);
}

async function fetchWithFallback(main: string, sample: string): Promise<{ data: unknown; source: string }> {
  try {
    return { data: await fetchJson(main), source: main };
  } catch (e) {
    console.warn(`[data] ${String(e)} — using ${sample}`);
    return { data: await fetchJson(sample), source: sample };
  }
}

export type LoadedDictionary = Dictionary & { source: string };
export type LoadedTemplates = TemplateSet & { source: string };

let dictPromise: Promise<LoadedDictionary> | null = null;
let tplPromise: Promise<LoadedTemplates> | null = null;

export function loadDictionary(): Promise<LoadedDictionary> {
  if (!dictPromise) {
    dictPromise = fetchWithFallback('data/nouns.json', 'data/nouns.sample.json')
      .then(({ data, source }) => {
        const d = buildDictionary(data);
        if (d.warnings.length) console.warn(`[data] nouns: ${d.warnings.length} warnings`, d.warnings.slice(0, 20));
        return Object.assign(d, { source });
      })
      .catch((e) => {
        dictPromise = null; // allow «Повторить»
        throw e;
      });
  }
  return dictPromise;
}

export function loadTemplates(): Promise<LoadedTemplates> {
  if (!tplPromise) {
    tplPromise = fetchWithFallback('data/templates.json', 'data/templates.sample.json')
      .then(({ data, source }) => {
        const t = buildTemplateSet(data as TemplatesFile);
        if (t.warnings.length) console.warn(`[data] templates: ${t.warnings.length} warnings`, t.warnings.slice(0, 20));
        return Object.assign(t, { source });
      })
      .catch((e) => {
        tplPromise = null;
        throw e;
      });
  }
  return tplPromise;
}

/** Start loading in the background after the first paint. */
export function preloadData(): void {
  const start = () => {
    loadDictionary()
      .then(() => loadTemplates())
      .catch(() => {
        /* screens show the error state */
      });
  };
  const ric = (globalThis as { requestIdleCallback?: (cb: () => void) => void }).requestIdleCallback;
  if (ric) ric(start);
  else setTimeout(start, 200);
}
