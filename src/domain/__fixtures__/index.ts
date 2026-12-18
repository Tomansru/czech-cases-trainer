import nounsRaw from './nouns.fixture.json';
import templatesRaw from './templates.fixture.json';
import { buildDictionary } from '../dictionary';
import { buildTemplateSet } from '../templates';
import type { Noun, TemplatesFile } from '../types';
import { defaultSettings, emptyProgress } from '../progress';

export const fixtureDict = () => buildDictionary(nounsRaw);
export const fixtureTemplates = () => buildTemplateSet(templatesRaw as unknown as TemplatesFile);
export const noun = (id: string): Noun => {
  const n = fixtureDict().byId.get(id);
  if (!n) throw new Error(`no fixture noun ${id}`);
  return n;
};
export const NOW = '2026-12-18T10:00:00.000Z';
export const TODAY = 20805; // 2026-12-18
export const settings = () => defaultSettings();
export const progress = () => emptyProgress(NOW);
