/** Export / import of progress (SPEC §11.4). */
import type { Progress, Settings } from '../domain/types';
import { dayKey } from '../domain/dates';
import { totalAnswers } from '../domain/progress';
import { migrateProgress, migrateSettings } from './migrate';

export const APP_ID = 'czech-cases-trainer';

export interface ExportFile {
  app: typeof APP_ID;
  exportedAt: string;
  progress: Progress;
  settings: Settings;
}

export function buildExport(progress: Progress, settings: Settings, nowIso: string): string {
  const f: ExportFile = { app: APP_ID, exportedAt: nowIso, progress, settings };
  return JSON.stringify(f, null, 1);
}

export function exportFileName(today: number): string {
  return `czech-cases-progress-${dayKey(today)}.json`;
}

export type ImportError = 'notJson' | 'wrongApp' | 'future' | 'invalid';

export type ImportResult =
  | { ok: true; progress: Progress; settings: Settings | null; answersInFile: number }
  | { ok: false; error: ImportError };

export function parseImport(text: string, nowIso: string): ImportResult {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    return { ok: false, error: 'notJson' };
  }
  if (!raw || typeof raw !== 'object') return { ok: false, error: 'invalid' };
  const f = raw as Partial<ExportFile>;
  if (f.app !== APP_ID) return { ok: false, error: 'wrongApp' };
  const p = migrateProgress(f.progress, nowIso);
  if (!p.ok) return { ok: false, error: p.reason === 'future' ? 'future' : 'invalid' };
  const s = f.settings ? migrateSettings(f.settings) : null;
  return { ok: true, progress: p.value, settings: s && s.ok ? s.value : null, answersInFile: totalAnswers(p.value) };
}

export const IMPORT_ERRORS: Record<ImportError, string> = {
  notJson: 'Файл не является JSON.',
  wrongApp: 'Это не файл прогресса тренажёра.',
  future: 'Файл создан более новой версией приложения.',
  invalid: 'Файл повреждён или имеет неверную структуру.',
};
