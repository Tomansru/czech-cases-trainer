/**
 * App-wide exercise session: one useSession instance shared by /setup → /session → /summary,
 * the dictionary/templates loaders, and persistence of an unfinished session (SPEC §11: cct.session.v1).
 */
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useSession } from './useSession';
import { useDictionary, useTemplates } from './useData';
import type { SessionState } from '../domain/session';
import { browserStorage, clearSessionState, loadSessionState, saveSessionState } from '../storage/progress';

const SAVED_VERSION = 1;

interface SavedSession {
  v: number;
  savedAt: string;
  state: Omit<SessionState, 'progress'>;
}

type SessionApi = ReturnType<typeof useSession> & {
  dictState: ReturnType<typeof useDictionary>;
  tplState: ReturnType<typeof useTemplates>;
  /** an active (not finished) session is in memory */
  active: boolean;
};

const Ctx = createContext<SessionApi | null>(null);

const kv = browserStorage();

/** Interrupted session saved in localStorage (or null). */
export function loadSavedSession(): Omit<SessionState, 'progress'> | null {
  const s = loadSessionState<SavedSession>(kv);
  if (!s || s.v !== SAVED_VERSION || !s.state || !s.state.task || s.state.phase === 'done') return null;
  return s.state;
}

export function discardSavedSession(): void {
  clearSessionState(kv);
}

export function SessionProvider({ children }: { children: ReactNode }) {
  const dictState = useDictionary();
  const tplState = useTemplates();
  const dict = dictState.status === 'ready' ? dictState.data : null;
  const templates = tplState.status === 'ready' ? tplState.data : null;
  const session = useSession({ dict, templates });
  const state = session.state;

  // persist the unfinished session after every change; forget it when it is done
  useEffect(() => {
    if (!state) return;
    if (state.phase === 'done') {
      clearSessionState(kv);
      return;
    }
    const rest: Omit<SessionState, 'progress'> & { progress?: unknown } = { ...state };
    delete rest.progress;
    const saved: SavedSession = { v: SAVED_VERSION, savedAt: new Date().toISOString(), state: rest };
    saveSessionState(kv, saved);
  }, [state]);

  const active = !!state && state.phase !== 'done';
  const value = useMemo<SessionApi>(() => ({ ...session, dictState, tplState, active }), [session, dictState, tplState, active]);
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppSession(): SessionApi {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppSession outside SessionProvider');
  return v;
}
