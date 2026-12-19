/**
 * App-wide exercise session: one useSession instance shared by /setup → /session → /summary,
 * the dictionary/templates loaders, and persistence of an unfinished session (SPEC §11: STORAGE_KEYS.session).
 */
import { createContext, useContext, useEffect, useMemo, type ReactNode } from 'react';
import { useSession } from './useSession';
import { useDictionary, useTemplates } from './useData';
import type { SessionState } from '../domain/session';
import { browserStorage, readStored, removeStored, STORAGE_KEYS, writeStored } from '../storage/storage';

/** The session is stored without `progress` (that one is saved separately). */
type SavedSession = Omit<SessionState, 'progress'>;

const isUnfinished = (x: unknown): x is SavedSession => {
  const s = x as Partial<SavedSession> | null;
  return !!s && typeof s === 'object' && !!s.task && !!s.config && s.phase !== 'done';
};

type SessionApi = ReturnType<typeof useSession> & {
  dictState: ReturnType<typeof useDictionary>;
  tplState: ReturnType<typeof useTemplates>;
  /** an active (not finished) session is in memory */
  active: boolean;
};

const Ctx = createContext<SessionApi | null>(null);

const kv = browserStorage();

/** Interrupted session saved in localStorage (or null). */
export function loadSavedSession(): SavedSession | null {
  const r = readStored(kv, STORAGE_KEYS.session, (d) => (isUnfinished(d) ? d : null));
  return r.status === 'ok' ? r.value : null;
}

export function discardSavedSession(): void {
  removeStored(kv, STORAGE_KEYS.session);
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
      discardSavedSession();
      return;
    }
    const rest: SavedSession & { progress?: unknown } = { ...state };
    delete rest.progress;
    writeStored(kv, STORAGE_KEYS.session, rest);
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
