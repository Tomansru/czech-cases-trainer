/** App-wide state: progress + settings with localStorage persistence (SPEC §11.3). */
import { createContext, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import type { Progress, Settings } from '../domain/types';
import { dayIndexFromDate } from '../domain/dates';
import {
  browserStorage, createProgressSaver, loadProgress, loadSettings, saveSettings, STORAGE_KEYS, type LoadStatus,
} from '../storage/progress';

interface AppStore {
  progress: Progress;
  setProgress: (p: Progress) => void;
  settings: Settings;
  setSettings: (s: Settings) => void;
  /** dayIndex of today (local date) */
  today: number;
  loadStatus: LoadStatus;
  writeFailed: boolean;
}

const Ctx = createContext<AppStore | null>(null);

export function AppStoreProvider({ children }: { children: ReactNode }) {
  const kv = useMemo(() => browserStorage(), []);
  const [initial] = useState(() => loadProgress(kv, new Date().toISOString()));
  const [progress, setProgressState] = useState<Progress>(initial.progress);
  const [settings, setSettingsState] = useState<Settings>(() => loadSettings(kv));
  const [writeFailed, setWriteFailed] = useState(false);
  const [today, setToday] = useState(() => dayIndexFromDate(new Date()));
  const saver = useRef(createProgressSaver(kv, { readOnly: initial.readOnly, onError: () => setWriteFailed(true) }));

  const setProgress = useCallback((p: Progress) => {
    setProgressState(p);
    saver.current.schedule(p);
  }, []);
  const setSettings = useCallback(
    (s: Settings) => {
      setSettingsState(s);
      saveSettings(kv, s);
    },
    [kv],
  );

  // flush on hide; refresh "today" when the tab becomes visible again
  useEffect(() => {
    const onHide = () => {
      if (document.visibilityState === 'hidden') saver.current.flush();
      else setToday(dayIndexFromDate(new Date()));
    };
    const onPageHide = () => saver.current.flush();
    document.addEventListener('visibilitychange', onHide);
    window.addEventListener('pagehide', onPageHide);
    return () => {
      document.removeEventListener('visibilitychange', onHide);
      window.removeEventListener('pagehide', onPageHide);
    };
  }, []);

  // another tab changed the progress
  useEffect(() => {
    const onStorage = (e: StorageEvent) => {
      if (e.key !== STORAGE_KEYS.progress || !e.newValue) return;
      const r = loadProgress(kv, new Date().toISOString());
      if (r.status === 'ok' && r.progress.updatedAt > progress.updatedAt) setProgressState(r.progress);
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [kv, progress.updatedAt]);

  // theme
  useEffect(() => {
    document.documentElement.dataset.theme = settings.theme;
  }, [settings.theme]);

  const value = useMemo<AppStore>(
    () => ({ progress, setProgress, settings, setSettings, today, loadStatus: initial.status, writeFailed }),
    [progress, setProgress, settings, setSettings, today, initial.status, writeFailed],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppStore(): AppStore {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppStore outside AppStoreProvider');
  return v;
}
