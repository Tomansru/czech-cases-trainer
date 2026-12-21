/**
 * localStorage persistence (SPEC §11). Storage is injected (KV) so it can be tested without a browser.
 *
 * Every key holds an envelope `{ version: STORAGE_VERSION, data }`. A value of another version, unparsable JSON
 * or data of the wrong shape is ignored: the app starts from a clean state (there are no migrations).
 */
import type { Progress, Settings } from '../domain/types';
import { defaultSettings, emptyProgress } from '../domain/progress';
import { parseProgress, parseSettings } from './validate';

export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

/** Version of everything the app stores (localStorage and export files). Bump it when any stored shape changes. */
export const STORAGE_VERSION = 2;

export const STORAGE_KEYS = {
  progress: 'cct.progress',
  settings: 'cct.settings',
  /** unfinished exercise session */
  session: 'cct.session',
  /** remembered session-setup forms, per stage */
  setup: 'cct.setup',
} as const;

type StorageKey = (typeof STORAGE_KEYS)[keyof typeof STORAGE_KEYS];

type Read<T> = { status: 'ok'; value: T } | { status: 'empty' | 'invalid' | 'unavailable' };

/** Reads a key; `parse` validates the payload (null = wrong shape). */
export function readStored<T>(kv: KV | null, key: StorageKey, parse: (data: unknown) => T | null): Read<T> {
  if (!kv) return { status: 'unavailable' };
  let raw: string | null;
  try {
    raw = kv.getItem(key);
  } catch {
    return { status: 'unavailable' };
  }
  if (raw == null) return { status: 'empty' };
  try {
    const env = JSON.parse(raw) as { version?: unknown; data?: unknown } | null;
    if (!env || env.version !== STORAGE_VERSION) return { status: 'invalid' };
    const value = parse(env.data);
    return value === null ? { status: 'invalid' } : { status: 'ok', value };
  } catch {
    return { status: 'invalid' };
  }
}

/** Returns false if the write failed (quota, private mode). */
export function writeStored(kv: KV | null, key: StorageKey, data: unknown): boolean {
  if (!kv) return false;
  try {
    kv.setItem(key, JSON.stringify({ version: STORAGE_VERSION, data }));
    return true;
  } catch {
    return false;
  }
}

export function removeStored(kv: KV | null, key: StorageKey): void {
  try {
    kv?.removeItem(key);
  } catch {
    /* ignore */
  }
}

// ---------------------------------------------------------------- progress & settings

/** `reset`: something was stored but could not be read (another version or corrupted) — started from scratch. */
export type LoadStatus = 'empty' | 'ok' | 'reset' | 'unavailable';

export function loadProgress(kv: KV | null, nowIso: string): { progress: Progress; status: LoadStatus } {
  const r = readStored(kv, STORAGE_KEYS.progress, parseProgress);
  if (r.status === 'ok') return { progress: r.value, status: 'ok' };
  return { progress: emptyProgress(nowIso), status: r.status === 'invalid' ? 'reset' : r.status };
}

export function saveProgress(kv: KV | null, p: Progress): boolean {
  return writeStored(kv, STORAGE_KEYS.progress, p);
}

export function loadSettings(kv: KV | null): Settings {
  const r = readStored(kv, STORAGE_KEYS.settings, parseSettings);
  return r.status === 'ok' ? r.value : defaultSettings();
}

export function saveSettings(kv: KV | null, s: Settings): boolean {
  return writeStored(kv, STORAGE_KEYS.settings, s);
}

export interface Timers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(id: unknown): void;
}

/**
 * Debounced saver: `schedule(p)` writes after `delayMs`; `flush()` writes immediately
 * (call it on visibilitychange→hidden and pagehide). `onError` fires once on the first failed write.
 */
export function createProgressSaver(kv: KV | null, opts: { delayMs?: number; timers?: Timers; onError?: () => void } = {}) {
  const delay = opts.delayMs ?? 300;
  const timers: Timers = opts.timers ?? {
    setTimeout: (fn, ms) => globalThis.setTimeout(fn, ms),
    clearTimeout: (id) => globalThis.clearTimeout(id as number),
  };
  let pending: Progress | null = null;
  let timer: unknown = null;
  let errorReported = false;
  const write = () => {
    timer = null;
    if (!pending) return;
    const ok = saveProgress(kv, pending);
    pending = null;
    if (!ok && !errorReported) {
      errorReported = true;
      opts.onError?.();
    }
  };
  return {
    schedule(p: Progress) {
      pending = p;
      if (timer != null) timers.clearTimeout(timer);
      timer = timers.setTimeout(write, delay);
    },
    flush() {
      if (timer != null) timers.clearTimeout(timer);
      write();
    },
  };
}

/** Browser localStorage, or null when unavailable (also during the build-time prerender in Node). */
export function browserStorage(): KV | null {
  if (typeof window === 'undefined') return null;
  try {
    const ls = globalThis.localStorage;
    const k = '__cct_probe__';
    ls.setItem(k, '1');
    ls.removeItem(k);
    return ls;
  } catch {
    return null;
  }
}
