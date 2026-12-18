/**
 * Thin React wrapper over the pure session state machine (src/domain/session.ts).
 *
 *   const s = useSession({ dict, templates });
 *   s.start({ stage: 3, vzory: ['pán'] });
 *   s.task / s.phase / s.feedback / s.stepFeedback / s.supports
 *   s.answer({ kind: 'text', value: 'pánovi' });  s.hint();  s.next();  s.finish();
 *
 * Progress is written to the app store (and localStorage) after every answer.
 * Response time is measured from the moment a task (or step) becomes current.
 */
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import type { AnswerInput, Level } from '../domain/types';
import type { Dictionary } from '../domain/dictionary';
import type { TemplateSet } from '../domain/templates';
import {
  answer as answerFn, createSession, finish as finishFn, hint as hintFn, next as nextFn, setLevel as setLevelFn,
  summary as summaryFn, type SessionConfig, type SessionDeps, type SessionState,
} from '../domain/session';
import { useAppStore } from './store';

export interface UseSessionData {
  dict: Dictionary | null;
  templates: TemplateSet | null;
}

export function useSession(data: UseSessionData) {
  const { progress, setProgress, settings, today } = useAppStore();
  const [state, setState] = useState<SessionState | null>(null);
  const shownAt = useRef(0);

  const deps: SessionDeps = useMemo(
    () => ({ dict: data.dict, templates: data.templates, settings, today }),
    [data.dict, data.templates, settings, today],
  );
  const meta = () => ({ rtMs: Math.round(performance.now() - shownAt.current), nowIso: new Date().toISOString() });

  // restart the timer whenever a new task or step is shown
  const taskSeq = state?.task?.seq;
  const stepIndex = state?.stepIndex;
  const phase = state?.phase;
  useEffect(() => {
    if (phase === 'question') shownAt.current = performance.now();
  }, [taskSeq, stepIndex, phase]);

  // persist progress after each change made by the session
  const sessionProgress = state?.progress;
  useEffect(() => {
    if (sessionProgress && sessionProgress !== progress) setProgress(sessionProgress);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [sessionProgress]);

  const start = useCallback(
    (config: SessionConfig) => {
      const seed = config.seed ?? (Math.random() * 2 ** 32) >>> 0;
      setState(createSession(config, progress, deps, seed));
    },
    [progress, deps],
  );
  const answer = useCallback(
    (input: AnswerInput) => setState((s) => (s ? answerFn(s, input, deps, meta()) : s)),
    [deps],
  );
  const hint = useCallback(() => setState((s) => (s ? hintFn(s, deps, meta()) : s)), [deps]);
  const next = useCallback(() => setState((s) => (s ? nextFn(s, deps) : s)), [deps]);
  const finish = useCallback(
    (opts?: { skipErrors?: boolean }) => setState((s) => (s ? finishFn(s, deps, opts) : s)),
    [deps],
  );
  const setLevel = useCallback(
    (scope: string, level: Level | 'auto') => setState((s) => (s ? setLevelFn(s, scope, level) : s)),
    [],
  );
  const reset = useCallback(() => setState(null), []);
  const summary = useMemo(() => (state && state.phase === 'done' ? summaryFn(state) : null), [state]);

  return {
    state,
    task: state?.task ?? null,
    phase: state?.phase ?? null,
    feedback: state?.feedback ?? null,
    stepFeedback: state?.stepFeedback ?? null,
    supports: state?.supports ?? null,
    banner: state?.banner ?? null,
    summary,
    start,
    answer,
    hint,
    next,
    finish,
    setLevel,
    reset,
  };
}
