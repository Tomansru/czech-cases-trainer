/** Start a session and go to /session; reports why nothing could be started. */
import { useCallback } from 'react';
import { useNavigate } from 'react-router';
import { useAppSession } from '../../app/sessionContext';
import type { EmptyReason, SessionConfig } from '../../domain/session';
import { paths } from '../../app/routes';

export function needsDict(config: SessionConfig): boolean {
  const s = config.stage;
  if (s === 1) return config.exercise !== 'E1.1';
  return s === 'review' || s === 3 || s === 4 || s === 5 || s === 6;
}

export function needsTemplates(config: SessionConfig): boolean {
  return config.stage === 5 || config.stage === 6 || config.stage === 'review';
}

export function useStart() {
  const session = useAppSession();
  const navigate = useNavigate();
  return useCallback(
    (config: SessionConfig): EmptyReason | null => {
      const s = session.start(config);
      if (s.phase === 'done') return s.emptyReason ?? 'noTasks';
      navigate(paths.session);
      return null;
    },
    [session, navigate],
  );
}
