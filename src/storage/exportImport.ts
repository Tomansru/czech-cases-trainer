/** Export / import of progress (SPEC §11.4). Only files of the current STORAGE_VERSION are accepted. */
import type { Progress, Settings } from '../domain/types';
import { dayKey } from '../domain/dates';
import { totalAnswers } from '../domain/progress';
import { STORAGE_VERSION } from './storage';
import { parseProgress, parseSettings } from './validate';

const APP_ID = 'czech-cases-trainer';

interface ExportFile {
  app: typeof APP_ID;
  version: number;
  exportedAt: string;
  progress: Progress;
  settings: Settings;
}

export function buildExport(progress: Progress, settings: Settings, nowIso: string): string {
  const f: ExportFile = { app: APP_ID, version: STORAGE_VERSION, exportedAt: nowIso, progress, settings };
  return JSON.stringify(f, null, 1);
}

export function exportFileName(today: number): string {
  return `czech-cases-progress-${dayKey(today)}.json`;
}

export type ImportError = 'notJson' | 'wrongApp' | 'version' | 'invalid';

export type ImportResult =
  | { ok: true; progress: Progress; settings: Settings | null; answersInFile: number }
  | { ok: false; error: ImportError };

export function parseImport(text: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'notJson' };
  }
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'invalid' };
  const f = raw as Partial<Record<keyof ExportFile, unknown>>;
  if (f.app !== APP_ID) return { ok: false, error: 'wrongApp' };
  if (f.version !== STORAGE_VERSION) return { ok: false, error: 'version' };
  const progress = parseProgress(f.progress);
  if (!progress) return { ok: false, error: 'invalid' };
  return { ok: true, progress, settings: parseSettings(f.settings), answersInFile: totalAnswers(progress) };
}
