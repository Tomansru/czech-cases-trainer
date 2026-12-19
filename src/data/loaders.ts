/**
 * Lazy loading of the dictionary and templates (SPEC §14.1): promise singletons fetched
 * relative to the site base. A failed load rejects; the screens show the load-error state with «Повторить».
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

let dictPromise: Promise<Dictionary> | null = null;
let tplPromise: Promise<TemplateSet> | null = null;

export function loadDictionary(): Promise<Dictionary> {
  if (!dictPromise) {
    dictPromise = fetchJson('data/nouns.json')
      .then((data) => {
        const d = buildDictionary(data);
        if (d.warnings.length) console.warn(`[data] nouns: ${d.warnings.length} warnings`, d.warnings.slice(0, 20));
        return d;
      })
      .catch((e) => {
        dictPromise = null; // allow «Повторить»
        throw e;
      });
  }
  return dictPromise;
}

export function loadTemplates(): Promise<TemplateSet> {
  if (!tplPromise) {
    tplPromise = fetchJson('data/templates.json')
      .then((data) => {
        const t = buildTemplateSet(data as TemplatesFile);
        if (t.warnings.length) console.warn(`[data] templates: ${t.warnings.length} warnings`, t.warnings.slice(0, 20));
        return t;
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
