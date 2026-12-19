/** localStorage persistence (SPEC §11). Storage is injected (KV) so it can be tested without a browser. */
import type { Progress, Settings } from '../domain/types';
import { defaultSettings, emptyProgress } from '../domain/progress';
import { migrateProgress, migrateSettings } from './migrate';

export interface KV {
  getItem(key: string): string | null;
  setItem(key: string, value: string): void;
  removeItem(key: string): void;
}

export const STORAGE_KEYS = {
  progress: 'cct.progress.v1',
  settings: 'cct.settings.v1',
  session: 'cct.session.v1',
  brokenPrefix: 'cct.progress.broken.',
} as const;

export type LoadStatus = 'empty' | 'ok' | 'migrated' | 'broken' | 'future' | 'unavailable';

export interface ProgressLoad {
  progress: Progress;
  status: LoadStatus;
  /** key where a corrupted value was backed up */
  brokenKey?: string;
  /** true when the stored data must not be overwritten (created by a newer app version) */
  readOnly: boolean;
}

export function loadProgress(kv: KV | null, nowIso: string): ProgressLoad {
  const fresh = (status: LoadStatus, extra: Partial<ProgressLoad> = {}): ProgressLoad => ({
    progress: emptyProgress(nowIso),
    status,
    readOnly: false,
    ...extra,
  });
  if (!kv) return fresh('unavailable');
  let raw: string | null;
  try {
    raw = kv.getItem(STORAGE_KEYS.progress);
  } catch {
    return fresh('unavailable');
  }
  if (raw == null) return fresh('empty');
  let parsed: unknown;
  try {
    parsed = JSON.parse(raw);
  } catch {
    return backupBroken(kv, raw, nowIso);
  }
  const r = migrateProgress(parsed, nowIso);
  if (r.ok) return { progress: r.value, status: r.migrated ? 'migrated' : 'ok', readOnly: false };
  if (r.reason === 'future') return fresh('future', { readOnly: true });
  return backupBroken(kv, raw, nowIso);
}

function backupBroken(kv: KV, raw: string, nowIso: string): ProgressLoad {
  const brokenKey = STORAGE_KEYS.brokenPrefix + nowIso.replace(/[:.]/g, '-');
  try {
    kv.setItem(brokenKey, raw);
  } catch {
    /* ignore */
  }
  return { progress: emptyProgress(nowIso), status: 'broken', brokenKey, readOnly: false };
}

/** Returns false if the write failed (quota, private mode). */
export function saveProgress(kv: KV | null, p: Progress): boolean {
  if (!kv) return false;
  try {
    kv.setItem(STORAGE_KEYS.progress, JSON.stringify(p));
    return true;
  } catch {
    return false;
  }
}

export function loadSettings(kv: KV | null): Settings {
  if (!kv) return defaultSettings();
  try {
    const raw = kv.getItem(STORAGE_KEYS.settings);
    if (!raw) return defaultSettings();
    const r = migrateSettings(JSON.parse(raw));
    return r.ok ? r.value : defaultSettings();
  } catch {
    return defaultSettings();
  }
}

export function saveSettings(kv: KV | null, s: Settings): boolean {
  if (!kv) return false;
  try {
    kv.setItem(STORAGE_KEYS.settings, JSON.stringify(s));
    return true;
  } catch {
    return false;
  }
}

export interface Timers {
  setTimeout(fn: () => void, ms: number): unknown;
  clearTimeout(id: unknown): void;
}

/**
 * Debounced saver: `schedule(p)` writes after `delayMs`; `flush()` writes immediately
 * (call it on visibilitychange→hidden and pagehide). `onError` fires once on the first failed write.
 */
export function createProgressSaver(
  kv: KV | null,
  opts: { delayMs?: number; timers?: Timers; onError?: () => void; readOnly?: boolean } = {},
) {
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
    if (!pending || opts.readOnly) return;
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
    get hasPending() {
      return pending != null;
    },
  };
}

// ---------------------------------------------------------------- unfinished session

export function saveSessionState(kv: KV | null, state: unknown): void {
  if (!kv) return;
  try {
    kv.setItem(STORAGE_KEYS.session, JSON.stringify(state));
  } catch {
    /* ignore */
  }
}

export function loadSessionState<T>(kv: KV | null): T | null {
  if (!kv) return null;
  try {
    const raw = kv.getItem(STORAGE_KEYS.session);
    return raw ? (JSON.parse(raw) as T) : null;
  } catch {
    return null;
  }
}

/** The interrupted session, or null when there is none / it is of another version / it is finished. */
export function readSavedSession<S extends { task?: unknown; phase?: string }>(kv: KV | null, version: number): S | null {
  const s = loadSessionState<{ v: number; state?: S }>(kv);
  if (!s || s.v !== version || !s.state || !s.state.task || s.state.phase === 'done') return null;
  return s.state;
}

export function clearSessionState(kv: KV | null): void {
  try {
    kv?.removeItem(STORAGE_KEYS.session);
  } catch {
    /* ignore */
  }
}

/** Browser localStorage, or null when unavailable. */
export function browserStorage(): KV | null {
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
