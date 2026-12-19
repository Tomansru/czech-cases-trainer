/** Layout and form primitives: ProgressBar, Segmented, Chip, Switch, Checkbox, Field, Tabs, Spinner. */
import { useId, useRef, type KeyboardEvent, type ReactNode } from 'react';

export interface ProgressBarProps {
  /** 0..1 */
  value: number;
  /** accessible text, e.g. «Освоено 40 %» */
  label: string;
  tone?: 'primary' | 'ok';
  /** px, default 6 */
  height?: number;
  /** color of the fill (CSS value), overrides tone */
  color?: string;
  className?: string;
  /** render as a real progressbar (value/min/max) instead of an image */
  progressbar?: { now: number; max: number };
}

export function ProgressBar({ value, label, tone = 'primary', height, color, className, progressbar }: ProgressBarProps) {
  const pct = Math.round(Math.max(0, Math.min(1, value)) * 1000) / 10;
  const cls = ['bar', tone === 'ok' ? 'bar--ok' : '', className ?? ''].filter(Boolean).join(' ');
  const a11y = progressbar
    ? { role: 'progressbar', 'aria-valuemin': 0, 'aria-valuemax': progressbar.max, 'aria-valuenow': progressbar.now, 'aria-label': label }
    : { role: 'img', 'aria-label': label };
  return (
    <span className={cls} style={height ? { height } : undefined} {...a11y}>
      <span style={{ width: `${pct}%`, ...(color ? { background: color } : {}) }} />
    </span>
  );
}

export interface SegOption<T extends string | number> {
  value: T;
  label: ReactNode;
  disabled?: boolean;
  title?: string;
}

/** Segmented control (single choice). */
export function Segmented<T extends string | number>({
  value,
  options,
  onChange,
  label,
}: {
  value: T;
  options: SegOption<T>[];
  onChange: (v: T) => void;
  /** accessible group name */
  label: string;
}) {
  return (
    <div className="seg" role="group" aria-label={label}>
      {options.map((o) => (
        <button
          key={String(o.value)}
          type="button"
          aria-pressed={o.value === value}
          disabled={o.disabled}
          title={o.title}
          onClick={() => onChange(o.value)}
        >
          {o.label}
        </button>
      ))}
    </div>
  );
}

/** Toggle chip (multi-choice). */
export function Chip({
  pressed,
  onToggle,
  children,
  title,
  lang,
  disabled,
}: {
  pressed: boolean;
  onToggle: () => void;
  children: ReactNode;
  title?: string;
  lang?: string;
  disabled?: boolean;
}) {
  return (
    <button type="button" className="chip" aria-pressed={pressed} onClick={onToggle} title={title} lang={lang} disabled={disabled}>
      {children}
    </button>
  );
}

/** iOS-like switch built on a checkbox. */
export function Switch({
  checked,
  onChange,
  label,
  hint,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  hint?: ReactNode;
}) {
  return (
    <label className="switch">
      <span>
        <span className="label">{label}</span>
        {hint && (
          <>
            <br />
            <span className="hint">{hint}</span>
          </>
        )}
      </span>
      <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  );
}

/** Plain checkbox with a caption (`.check`). */
export function Checkbox({
  checked,
  onChange,
  label,
  disabled,
}: {
  checked: boolean;
  onChange: (v: boolean) => void;
  label: ReactNode;
  disabled?: boolean;
}) {
  return (
    <label className="check">
      <input type="checkbox" checked={checked} disabled={disabled} onChange={(e) => onChange(e.target.checked)} />
      <span>{label}</span>
    </label>
  );
}

/** A labelled row of a settings form (`.field`). */
export function Field({ label, hint, children, labelFor }: { label?: ReactNode; hint?: ReactNode; children: ReactNode; labelFor?: string }) {
  return (
    <div className="field">
      {label &&
        (labelFor ? (
          <label className="label" htmlFor={labelFor}>
            {label}
          </label>
        ) : (
          <span className="label">{label}</span>
        ))}
      {children}
      {hint && <p className="hint">{hint}</p>}
    </div>
  );
}

export interface TabDef<T extends string> {
  id: T;
  label: ReactNode;
}

/** Tabs (role=tablist); arrow keys move between tabs. */
export function Tabs<T extends string>({ tabs, value, onChange, label }: { tabs: TabDef<T>[]; value: T; onChange: (v: T) => void; label: string }) {
  const id = useId();
  const ref = useRef<HTMLDivElement>(null);
  const onKey = (e: KeyboardEvent) => {
    if (e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
    const i = tabs.findIndex((t) => t.id === value);
    const j = (i + (e.key === 'ArrowRight' ? 1 : tabs.length - 1)) % tabs.length;
    onChange(tabs[j].id);
    const btn = ref.current?.querySelectorAll<HTMLButtonElement>('[role="tab"]')[j];
    btn?.focus();
  };
  return (
    <div className="tabs" role="tablist" aria-label={label} ref={ref} onKeyDown={onKey}>
      {tabs.map((t) => (
        <button
          key={t.id}
          id={`${id}-${t.id}`}
          type="button"
          role="tab"
          aria-selected={t.id === value}
          tabIndex={t.id === value ? 0 : -1}
          onClick={() => onChange(t.id)}
        >
          {t.label}
        </button>
      ))}
    </div>
  );
}

export function Spinner({ label }: { label: string }) {
  return <span className="spinner" role="status" aria-label={label} />;
}
