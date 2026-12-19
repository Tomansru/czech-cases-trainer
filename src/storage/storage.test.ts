import { describe, expect, it, vi } from 'vitest';
import { STORAGE_KEYS, createProgressSaver, loadProgress, loadSettings, readSavedSession, saveProgress, type KV } from './progress';
import { migrateProgress, sanitizeSettings } from './migrate';
import { buildExport, exportFileName, parseImport } from './exportImport';
import { defaultSettings, emptyProgress } from '../domain/progress';

const NOW = '2026-12-18T10:00:00.000Z';

function memKV(init: Record<string, string> = {}): KV & { data: Map<string, string> } {
  const data = new Map(Object.entries(init));
  return {
    data,
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => void data.set(k, v),
    removeItem: (k) => void data.delete(k),
  };
}

describe('storage/progress', () => {
  it('empty storage → fresh progress', () => {
    const r = loadProgress(memKV(), NOW);
    expect(r.status).toBe('empty');
    expect(r.progress.version).toBe(1);
  });

  it('round-trip survives a reload', () => {
    const kv = memKV();
    const p = emptyProgress(NOW);
    p.starred.push('pes');
    expect(saveProgress(kv, p)).toBe(true);
    const r = loadProgress(kv, NOW);
    expect(r.status).toBe('ok');
    expect(r.progress).toEqual(p);
  });

  it('corrupted JSON is backed up and replaced by an empty progress', () => {
    const kv = memKV({ [STORAGE_KEYS.progress]: '{not json' });
    const r = loadProgress(kv, NOW);
    expect(r.status).toBe('broken');
    expect(r.brokenKey).toMatch(/^cct\.progress\.broken\./);
    expect(kv.data.get(r.brokenKey!)).toBe('{not json');
  });

  it('future version: progress not touched, read-only', () => {
    const raw = JSON.stringify({ version: 99, foo: 1 });
    const kv = memKV({ [STORAGE_KEYS.progress]: raw });
    const r = loadProgress(kv, NOW);
    expect(r.status).toBe('future');
    expect(r.readOnly).toBe(true);
    const saver = createProgressSaver(kv, { readOnly: true, delayMs: 0 });
    saver.schedule(r.progress);
    saver.flush();
    expect(kv.data.get(STORAGE_KEYS.progress)).toBe(raw);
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

  it('settings: defaults and sanitizing', () => {
    expect(loadSettings(memKV())).toEqual(defaultSettings());
    expect(loadSettings(memKV({ [STORAGE_KEYS.settings]: 'garbage' }))).toEqual(defaultSettings());
    expect(sanitizeSettings({ version: 1, theme: 'neon', maxRank: 2000 })).toMatchObject({ theme: 'system', maxRank: 2000 });
  });
});

describe('storage/migrate', () => {
  it('v0 (no version) → v1 with defaults', () => {
    const r = migrateProgress({ starred: ['pes'], units: { apply: { 'pán|1|sg': { box: 2 } } } }, NOW);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.migrated).toBe(true);
      expect(r.value.version).toBe(1);
      expect(r.value.starred).toEqual(['pes']);
      expect(r.value.units.pattern).toEqual({});
      expect(r.value.units.apply['pán|1|sg']).toEqual({ box: 2 });
    }
  });
  it('runs a migration chain', () => {
    const migrations = {
      0: (raw: Record<string, unknown>) => ({ ...raw, version: 1 }),
      1: (raw: Record<string, unknown>) => ({ ...raw, version: 2, starred: ['migrated'] }),
    };
    const r = migrateProgress({ version: 0 }, NOW, migrations, 2);
    expect(r.ok && r.value.starred).toEqual(['migrated']);
  });
  it('rejects future and invalid data', () => {
    expect(migrateProgress({ version: 2 }, NOW)).toMatchObject({ ok: false, reason: 'future' });
    expect(migrateProgress('x', NOW)).toMatchObject({ ok: false, reason: 'invalid' });
    expect(migrateProgress([], NOW)).toMatchObject({ ok: false, reason: 'invalid' });
    expect(migrateProgress({ version: -1 }, NOW)).toMatchObject({ ok: false, reason: 'invalid' });
  });
});

describe('storage/exportImport', () => {
  it('export → import round-trip', () => {
    const p = emptyProgress(NOW);
    p.days['2026-12-18'] = { answers: 12, correct: 10, ms: 1000 };
    const text = buildExport(p, defaultSettings(), NOW);
    const r = parseImport(text, NOW);
    expect(r.ok).toBe(true);
    if (r.ok) {
      expect(r.progress).toEqual(p);
      expect(r.settings).toEqual(defaultSettings());
      expect(r.answersInFile).toBe(12);
    }
    expect(exportFileName(20805)).toBe('czech-cases-progress-2026-12-18.json');
  });
  it('rejects foreign / broken files', () => {
    expect(parseImport('nope', NOW)).toEqual({ ok: false, error: 'notJson' });
    expect(parseImport('{"app":"other"}', NOW)).toEqual({ ok: false, error: 'wrongApp' });
    expect(parseImport('{"app":"czech-cases-trainer","progress":{"version":5}}', NOW)).toEqual({ ok: false, error: 'future' });
    expect(parseImport('{"app":"czech-cases-trainer","progress":7}', NOW)).toEqual({ ok: false, error: 'invalid' });
  });
});

describe('saved session', () => {
  const task = { kind: 'classify', exercise: 'E0.1', statKey: 'E0.1' };

  it('a regular saved session is restored', () => {
    const kv = memKV();
    const state = { phase: 'question', task, config: { stage: 0 } };
    kv.setItem(STORAGE_KEYS.session, JSON.stringify({ v: 1, state }));
    expect(readSavedSession(kv, 1)).toEqual(state);
  });

  it('a session of another version or a finished one is ignored', () => {
    const kv = memKV();
    kv.setItem(STORAGE_KEYS.session, JSON.stringify({ v: 1, state: { phase: 'question', task } }));
    expect(readSavedSession(kv, 2)).toBeNull();
    kv.setItem(STORAGE_KEYS.session, JSON.stringify({ v: 2, state: { phase: 'done', task } }));
    expect(readSavedSession(kv, 2)).toBeNull();
  });
});
