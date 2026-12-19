import { describe, expect, it } from 'vitest';
import { triggerLabel } from './templates';
import { markTableUsed, type SessionState } from './session';
import { sessionProgress } from './sessionSummary';

describe('final polish', () => {
  it('trigger labels are Russian for functional keys, Czech for prepositions/verbs', () => {
    expect(triggerLabel('function:subject')).toBe('подлежащее');
    expect(triggerLabel('address:name')).toBe('обращение по имени');
    expect(triggerLabel('prep:před')).toBe('před');
    expect(triggerLabel('verb:mít rád')).toBe('mít rád');
  });

  const base = { phase: 'question', task: { kind: 'form' }, supports: { table: false }, revealed: [] } as unknown as SessionState;
  it('opening the reference counts as the «table» hint (once, not when the table is visible)', () => {
    const a = markTableUsed(base);
    expect(a.revealed).toEqual(['table']);
    expect(markTableUsed(a).revealed).toEqual(['table']);
    expect(markTableUsed({ ...base, supports: { table: true } } as unknown as SessionState).revealed).toEqual([]);
  });

  it('errors round shows progress over the errors', () => {
    const s = {
      part: 'errors', phase: 'question', task: { origin: 'errors' }, mainAnswered: 20, length: 20,
      errorQueue: [{}, {}], records: [{ origin: 'main' }, { origin: 'errors' }],
    } as unknown as SessionState;
    expect(sessionProgress(s)).toEqual({ done: 1, total: 4, part: 'errors' });
  });
});
