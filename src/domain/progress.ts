/** Pure progress reducer: AnswerEvent[] → new ProgressV1 (SPEC §10.3, §11, §13). */
import type { AnswerEvent, Layer, Progress, Settings, SimpleStat } from './types';
import { updateUnit } from './srs';
import { dayKey, dayIndexFromKey } from './dates';

export const PROGRESS_VERSION = 1;
export const SETTINGS_VERSION = 1;
export const HARD_WORDS_MAX = 300;
export const DAYS_MAX = 400;
export const STREAK_MIN_ANSWERS = 10;

export function emptyProgress(nowIso: string): Progress {
  return {
    version: 1,
    createdAt: nowIso,
    updatedAt: nowIso,
    units: { pattern: {}, apply: {}, recog: {}, vzorPick: {} },
    levels: {},
    simple: {},
    letters: {},
    triggers: {},
    confusion: {},
    hardWords: {},
    starred: [],
    portions: {},
    days: {},
    streak: { current: 0, best: 0, lastDay: '' },
    diacriticSlips: 0,
    moduleDone: {},
  };
}

export function defaultSettings(): Settings {
  return {
    version: 1,
    theme: 'system',
    forgiveDiacritics: true,
    numberMode: 'both',
    sessionLength: 20,
    answerMode: 'auto',
    maxRank: 1000,
    includeIrregular: false,
    showKeyboard: 'auto',
    sound: false,
    dailyGoal: 40,
  };
}

function pushRecent(arr: boolean[], v: boolean, max: number): boolean[] {
  return [...arr, v].slice(-max);
}

export function applyEvents(progress: Progress, events: AnswerEvent[], today: number, nowIso: string): Progress {
  if (events.length === 0) return progress;
  const p: Progress = {
    ...progress,
    units: {
      pattern: { ...progress.units.pattern },
      apply: { ...progress.units.apply },
      recog: { ...progress.units.recog },
      vzorPick: { ...progress.units.vzorPick },
    },
    simple: { ...progress.simple },
    letters: { ...progress.letters },
    triggers: { ...progress.triggers },
    confusion: { ...progress.confusion },
    hardWords: { ...progress.hardWords },
    days: { ...progress.days },
    streak: { ...progress.streak },
  };
  const dk = dayKey(today);
  for (const e of events) {
    if (e.layer === 'simple') {
      const s: SimpleStat = p.simple[e.key] ?? { recent: [], seen: 0, correct: 0 };
      p.simple[e.key] = {
        recent: pushRecent(s.recent, e.correct, 20),
        seen: s.seen + 1,
        correct: s.correct + (e.correct ? 1 : 0),
      };
    } else {
      const layer = e.layer as Layer;
      p.units[layer][e.key] = updateUnit(p.units[layer][e.key], {
        layer,
        correct: e.correct,
        mode: e.mode,
        effectiveLevel: e.effectiveLevel,
        hinted: e.hinted,
        diacriticSlip: e.diacriticSlip,
        rtMs: e.rtMs,
        today,
      });
      if (layer === 'vzorPick' && !e.correct && e.chosen && e.chosen !== e.key) {
        const row = { ...(p.confusion[e.key] ?? {}) };
        row[e.chosen] = (row[e.chosen] ?? 0) + 1;
        p.confusion[e.key] = row;
      }
      if (layer === 'recog' && e.triggerKey) {
        const t = p.triggers[e.triggerKey] ?? { seen: 0, wrong: 0 };
        p.triggers[e.triggerKey] = { seen: t.seen + 1, wrong: t.wrong + (e.correct && !e.hinted ? 0 : 1) };
      }
      if (layer === 'apply' && e.wordId) {
        const h = p.hardWords[e.wordId];
        if (!e.correct) {
          p.hardWords[e.wordId] = { wrong: (h?.wrong ?? 0) + 1, okStreak: 0, last: today };
        } else if (h && !e.hinted) {
          const ok = h.okStreak + 1;
          if (ok >= 2) delete p.hardWords[e.wordId];
          else p.hardWords[e.wordId] = { ...h, okStreak: ok, last: today };
        }
      }
    }
    if (e.letter) {
      const l = p.letters[e.letter] ?? { seen: 0, wrong: 0 };
      p.letters[e.letter] = { seen: l.seen + 1, wrong: l.wrong + (e.correct ? 0 : 1) };
    }
    if (e.diacriticSlip) p.diacriticSlips += 1;
    if (e.countsAsAnswer) {
      const d = p.days[dk] ?? { answers: 0, correct: 0, ms: 0 };
      p.days[dk] = { answers: d.answers + 1, correct: d.correct + (e.correct ? 1 : 0), ms: d.ms + Math.max(0, e.rtMs) };
    }
  }
  // cap hardWords (evict the oldest)
  const hw = Object.entries(p.hardWords);
  if (hw.length > HARD_WORDS_MAX) {
    hw.sort((a, b) => a[1].last - b[1].last);
    for (const [id] of hw.slice(0, hw.length - HARD_WORDS_MAX)) delete p.hardWords[id];
  }
  // cap days
  const dayKeys = Object.keys(p.days).sort();
  if (dayKeys.length > DAYS_MAX) for (const k of dayKeys.slice(0, dayKeys.length - DAYS_MAX)) delete p.days[k];
  // day streak
  if ((p.days[dk]?.answers ?? 0) >= STREAK_MIN_ANSWERS && p.streak.lastDay !== dk) {
    const yesterday = dayKey(today - 1);
    const current = p.streak.lastDay === yesterday ? p.streak.current + 1 : 1;
    p.streak = { current, best: Math.max(p.streak.best, current), lastDay: dk };
  }
  p.updatedAt = nowIso;
  return p;
}

/** Streak as displayed today (0 if a calendar day was missed). */
export function currentStreak(p: Progress, today: number): number {
  if (!p.streak.lastDay) return 0;
  const last = dayIndexFromKey(p.streak.lastDay);
  return today - last <= 1 ? p.streak.current : 0;
}

export function toggleStar(p: Progress, wordId: string): Progress {
  const starred = p.starred.includes(wordId) ? p.starred.filter((x) => x !== wordId) : [...p.starred, wordId];
  return { ...p, starred };
}

/** Total number of answers ever recorded (for the import dialog). */
export function totalAnswers(p: Progress): number {
  return Object.values(p.days).reduce((s, d) => s + d.answers, 0);
}

/** Reset one stage: removes its layers/scopes. */
export function resetStage(p: Progress, stage: number): Progress {
  const q: Progress = structuredClone(p);
  const dropScopes = (prefix: string) => {
    for (const k of Object.keys(q.levels)) if (k === prefix || k.startsWith(prefix + ':')) delete q.levels[k];
    for (const k of Object.keys(q.moduleDone)) if (k === prefix || k.startsWith(prefix + ':')) delete q.moduleDone[k];
  };
  const dropSimple = (prefix: string) => {
    for (const k of Object.keys(q.simple)) if (k.startsWith(prefix)) delete q.simple[k];
  };
  switch (stage) {
    case 0:
      dropSimple('E0.');
      break;
    case 1:
      dropSimple('E1.');
      q.letters = {};
      q.units.vzorPick = {};
      q.confusion = {};
      break;
    case 2:
      q.units.pattern = {};
      q.portions = {};
      dropScopes('m2');
      break;
    case 3:
    case 4:
      q.units.apply = {};
      q.hardWords = {};
      dropScopes('m3');
      dropScopes('m4');
      break;
    case 5:
    case 6:
      q.units.recog = {};
      q.triggers = {};
      dropScopes(`m${stage}`);
      break;
  }
  return q;
}
