import { describe, expect, it, vi } from 'vitest';
import {
  STORAGE_KEYS, STORAGE_VERSION, createProgressSaver, loadProgress, loadSettings, readStored, saveProgress, saveSettings, writeStored, type KV,
} from './storage';
import { parseProgress, parseSettings } from './validate';
import { buildExport, exportFileName, parseImport } from './exportImport';
import { defaultSettings, emptyProgress } from '../domain/progress';

const NOW = '2026-12-18T10:00:00.000Z';

function memKV(init: Record<string, string> = {}): KV & { data: Map<string, string> } {
  const data = new Map(Object.entries(init));
  return {
    data,
    getItem: (k: string) => data.get(k) ?? null,
    setItem: (k: string, v: string) => void data.set(k, v),
    removeItem: (k: string) => void data.delete(k),
  };
}

const envelope = (data: unknown, version = STORAGE_VERSION) => JSON.stringify({ version, data });

describe('storage', () => {
  it('empty storage → fresh progress', () => {
    const r = loadProgress(memKV(), NOW);
    expect(r.status).toBe('empty');
    expect(r.progress).toEqual(emptyProgress(NOW));
  });

  it('round-trip survives a reload', () => {
    const kv = memKV();
    const p = emptyProgress(NOW);
    p.starred.push('pes');
    expect(saveProgress(kv, p)).toBe(true);
    expect(JSON.parse(kv.data.get(STORAGE_KEYS.progress)!).version).toBe(STORAGE_VERSION);
    const r = loadProgress(kv, NOW);
    expect(r.status).toBe('ok');
    expect(r.progress).toEqual(p);
  });

  it('corrupted JSON, another version or a wrong shape → clean state, nothing else written', () => {
    for (const raw of ['{not json', envelope(emptyProgress(NOW), STORAGE_VERSION + 1), envelope({ starred: [] }), JSON.stringify(emptyProgress(NOW))]) {
      const kv = memKV({ [STORAGE_KEYS.progress]: raw });
      const r = loadProgress(kv, NOW);
      expect(r.status).toBe('reset');
      expect(r.progress).toEqual(emptyProgress(NOW));
      expect([...kv.data.keys()]).toEqual([STORAGE_KEYS.progress]);
    }
  });

  it('no storage (private mode) → unavailable', () => {
    expect(loadProgress(null, NOW).status).toBe('unavailable');
    const throwing: KV = { getItem: () => { throw new Error('x'); }, setItem: () => { throw new Error('quota'); }, removeItem: () => {} };
    expect(loadProgress(throwing, NOW).status).toBe('unavailable');
    expect(saveProgress(throwing, emptyProgress(NOW))).toBe(false);
  });

  it('debounced saver writes once, flush writes now, error reported once', () => {
    vi.useFakeTimers();
    const kv = memKV();
    const spy = vi.spyOn(kv, 'setItem');
    const saver = createProgressSaver(kv, { delayMs: 300 });
    saver.schedule(emptyProgress(NOW));
    saver.schedule(emptyProgress(NOW));
    expect(spy).not.toHaveBeenCalled();
    vi.advanceTimersByTime(300);
    expect(spy).toHaveBeenCalledTimes(1);
    saver.schedule(emptyProgress(NOW));
    saver.flush();
    expect(spy).toHaveBeenCalledTimes(2);
    const onError = vi.fn();
    const bad = createProgressSaver({ getItem: () => null, setItem: () => { throw new Error('quota'); }, removeItem: () => {} }, { delayMs: 0, onError });
    bad.schedule(emptyProgress(NOW));
    bad.flush();
    bad.schedule(emptyProgress(NOW));
    bad.flush();
    expect(onError).toHaveBeenCalledTimes(1);
    vi.useRealTimers();
  });

  it('settings: round-trip, defaults for missing / invalid data', () => {
    const kv = memKV();
    expect(loadSettings(kv)).toEqual(defaultSettings());
    saveSettings(kv, { ...defaultSettings(), theme: 'dark' });
    expect(loadSettings(kv).theme).toBe('dark');
    expect(loadSettings(memKV({ [STORAGE_KEYS.settings]: 'garbage' }))).toEqual(defaultSettings());
    expect(loadSettings(memKV({ [STORAGE_KEYS.settings]: envelope({ ...defaultSettings(), theme: 'neon' }) }))).toEqual(defaultSettings());
  });

  it('readStored / writeStored: envelope with the storage version', () => {
    const kv = memKV();
    writeStored(kv, STORAGE_KEYS.setup, { 2: { length: 10 } });
    expect(readStored(kv, STORAGE_KEYS.setup, (d) => d)).toEqual({ status: 'ok', value: { 2: { length: 10 } } });
    expect(readStored(kv, STORAGE_KEYS.session, (d) => d)).toEqual({ status: 'empty' });
    expect(readStored(kv, STORAGE_KEYS.setup, () => null)).toEqual({ status: 'invalid' });
  });
});

describe('validate', () => {
  it('accepts the current shapes only', () => {
    expect(parseProgress(emptyProgress(NOW))).toEqual(emptyProgress(NOW));
    expect(parseProgress({ ...emptyProgress(NOW), units: { apply: {} } })).toBeNull();
    expect(parseProgress([])).toBeNull();
    expect(parseSettings(defaultSettings())).toEqual(defaultSettings());
    expect(parseSettings({ ...defaultSettings(), extra: 1 })).toEqual(defaultSettings());
    expect(parseSettings({ ...defaultSettings(), dailyGoal: 0 })).toBeNull();
  });
});

describe('exportImport', () => {
  it('export → import round-trip', () => {
    const p = emptyProgress(NOW);
    p.days['2026-12-18'] = { answers: 12, correct: 10, ms: 1000 };
    const text = buildExport(p, defaultSettings(), NOW);
    const r = parseImport(text);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.progress).toEqual(p);
      expect(r.settings).toEqual(defaultSettings());
      expect(r.answersInFile).toBe(12);
    }
    expect(exportFileName(20805)).toBe('czech-cases-progress-2026-12-18.json');
  });

  it('rejects foreign, broken and other-version files', () => {
    const p = emptyProgress(NOW);
    expect(parseImport('nope')).toEqual({ ok: false, error: 'notJson' });
    expect(parseImport('{"app":"other"}')).toEqual({ ok: false, error: 'wrongApp' });
    const file = (over: object) => JSON.stringify({ app: 'czech-cases-trainer', version: STORAGE_VERSION, progress: p, ...over });
    expect(parseImport(file({ version: STORAGE_VERSION - 1 }))).toEqual({ ok: false, error: 'version' });
    expect(parseImport(file({ version: undefined }))).toEqual({ ok: false, error: 'version' });
    expect(parseImport(file({ progress: 7 }))).toEqual({ ok: false, error: 'invalid' });
    expect(parseImport(file({ settings: { theme: 'neon' } }))).toMatchObject({ ok: true, settings: null });
  });
});
