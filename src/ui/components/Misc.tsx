/** Small shared pieces: goal ring, Leitner box number, plaque, loading / error states. */
import type { ReactNode } from 'react';
import type { Box } from '../../domain/types';
import { Icon, type IconName } from './Icon';
import { Button } from './Button';
import { Spinner } from './Controls';
import { ru } from '../../i18n/ru';

/** Daily goal ring (design `.ring`). */
export function Ring({ done, goal }: { done: number; goal: number }) {
  const p = goal > 0 ? Math.min(1, done / goal) : 0;
  const C = 2 * Math.PI * 26;
  return (
    <div className="ring" role="img" aria-label={ru.home.ringLabel(done, goal)}>
      <svg viewBox="0 0 64 64">
        <circle className="ring-bg" cx="32" cy="32" r="26" fill="none" strokeWidth="7" />
        <circle
          className="ring-fg"
          cx="32"
          cy="32"
          r="26"
          fill="none"
          strokeWidth="7"
          strokeLinecap="round"
          strokeDasharray={`${C * p} ${C}`}
        />
      </svg>
      <span>{Math.round(p * 100)}%</span>
    </div>
  );
}

/** Leitner box 0–5 as a colored square with the digit (heat-map colors; the digit carries the meaning). */
export function BoxNum({ box, title }: { box: Box | number; title?: string }) {
  return (
    <span className={`boxnum h${box}`} title={title ?? ru.boxTitle(box)}>
      {box}
    </span>
  );
}

/** Informational strip (level change, notes). */
export function Plaque({ icon = 'bulb', children }: { icon?: IconName; children: ReactNode }) {
  return (
    <div className="plaque" role="status">
      <Icon name={icon} size="sm" />
      <span>{children}</span>
    </div>
  );
}

export function LoadingState({ text = ru.loadingDict }: { text?: string }) {
  return (
    <div className="state-box" aria-live="polite">
      <Spinner label={text} />
      <p className="muted">{text}</p>
    </div>
  );
}

export function ErrorState({ text = ru.loadError, detail, onRetry }: { text?: string; detail?: string; onRetry?: () => void }) {
  return (
    <div className="state-box" role="alert">
      <Icon name="alert" />
      <p>{text}</p>
      {detail && <p className="muted small">{detail}</p>}
      {onRetry && (
        <Button variant="primary" icon="repeat" onClick={onRetry}>
          {ru.retry}
        </Button>
      )}
    </div>
  );
}
