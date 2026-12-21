/**
 * App-wide state: progress + settings with localStorage persistence (SPEC §11.3).
 *
 * `deferStorage` (prerendered page being hydrated, and the build-time prerender itself): the first render uses
 * the empty progress and default settings — exactly what the HTML was rendered with — and localStorage is read
 * after mount, in a transition (so React finishes hydrating before it applies the stored state). Without it
 * (empty app shell, dev server) storage is read synchronously before the first render, as before.
 */
import {
  createContext, startTransition, useCallback, useContext, useEffect, useMemo, useRef, useState, type ReactNode,
} from 'react';
import type { Progress, Settings } from '../domain/types';
import { dayIndexFromDate } from '../domain/dates';
import { defaultSettings, emptyProgress } from '../domain/progress';
import {
  browserStorage, createProgressSaver, loadProgress, loadSettings, saveSettings, STORAGE_KEYS, type KV, type LoadStatus,
} from '../storage/storage';

interface AppStore {
  progress: Progress;
  setProgress: (p: Progress) => void;
  settings: Settings;
  setSettings: (s: Settings) => void;
  /** dayIndex of today (local date) */
  today: number;
  loadStatus: LoadStatus;
  writeFailed: boolean;
  /** progress and settings have been read from storage (false only during hydration of a prerendered page) */
  ready: boolean;
}

interface Stored {
  progress: Progress;
  settings: Settings;
  status: LoadStatus;
}

function readStorage(kv: KV | null): Stored {
  const p = loadProgress(kv, new Date().toISOString());
  return { progress: p.progress, settings: loadSettings(kv), status: p.status };
}

const Ctx = createContext<AppStore | null>(null);

export function AppStoreProvider({ deferStorage = false, children }: { deferStorage?: boolean; children: ReactNode }) {
  const kv = useMemo(() => browserStorage(), []);
  const [stored, setStored] = useState<Stored | null>(() => (deferStorage ? null : readStorage(kv)));
  const [placeholder] = useState<Stored>(() => ({
    progress: emptyProgress(new Date().toISOString()),
    settings: defaultSettings(),
    status: 'empty',
  }));
  const [writeFailed, setWriteFailed] = useState(false);
  const [today, setToday] = useState(() => dayIndexFromDate(new Date()));
  const saver = useRef(createProgressSaver(kv, { onError: () => setWriteFailed(true) }));
  const ready = stored !== null;
  const { progress, settings, status } = stored ?? placeholder;

  // prerendered page: read storage after hydration
  useEffect(() => {
    if (ready) return;
    startTransition(() => setStored(readStorage(kv)));
  }, [ready, kv]);

  const setProgress = useCallback((p: Progress) => {
    setStored((s) => ({ ...(s ?? placeholder), progress: p }));
    saver.current.schedule(p);
  }, [placeholder]);
  const setSettings = useCallback(
    (x: Settings) => {
      setStored((s) => ({ ...(s ?? placeholder), settings: x }));
      saveSettings(kv, x);
    },
    [kv, placeholder],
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
      if (r.status === 'ok' && r.progress.updatedAt > progress.updatedAt) setStored((s) => s && { ...s, progress: r.progress });
    };
    window.addEventListener('storage', onStorage);
    return () => window.removeEventListener('storage', onStorage);
  }, [kv, progress.updatedAt]);

  // theme (index.html applies the stored theme before the first paint; this keeps it in sync afterwards)
  useEffect(() => {
    if (ready) document.documentElement.dataset.theme = settings.theme;
  }, [ready, settings.theme]);

  const value = useMemo<AppStore>(
    () => ({ progress, setProgress, settings, setSettings, today, loadStatus: status, writeFailed, ready }),
    [progress, setProgress, settings, setSettings, today, status, writeFailed, ready],
  );
  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useAppStore(): AppStore {
  const v = useContext(Ctx);
  if (!v) throw new Error('useAppStore outside AppStoreProvider');
  return v;
}
