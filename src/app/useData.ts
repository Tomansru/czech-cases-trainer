/** Hook around the lazy data loaders. */
import { useCallback, useEffect, useState } from 'react';
import { loadDictionary, loadTemplates } from '../data/loaders';
import type { Dictionary } from '../domain/dictionary';
import type { TemplateSet } from '../domain/templates';

export type DataState<T> = { status: 'loading' } | { status: 'ready'; data: T } | { status: 'error'; error: string };

function useLoader<T>(load: () => Promise<T>): DataState<T> & { retry: () => void } {
  const [state, setState] = useState<DataState<T>>({ status: 'loading' });
  const [attempt, setAttempt] = useState(0);
  useEffect(() => {
    let alive = true;
    load().then(
      (data) => alive && setState({ status: 'ready', data }),
      (e) => alive && setState({ status: 'error', error: String(e) }),
    );
    return () => {
      alive = false;
    };
  }, [load, attempt]);
  const retry = useCallback(() => {
    setState({ status: 'loading' });
    setAttempt((a) => a + 1);
  }, []);
  return { ...state, retry };
}

export const useDictionary = () => useLoader<Dictionary>(loadDictionary);
export const useTemplates = () => useLoader<TemplateSet>(loadTemplates);
