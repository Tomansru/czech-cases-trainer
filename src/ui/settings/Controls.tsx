import type { ReactNode } from 'react';
import c from '../screens/common.module.css';
import s from './settings.module.css';

export function Field({ label, hint, id, children }: { label: string; hint?: string; id: string; children: ReactNode }) {
  return (
    <div className={s.field} role="group" aria-labelledby={id}>
      <span className={s.label} id={id}>{label}</span>
      {children}
      {hint && <span className={s.hint}>{hint}</span>}
    </div>
  );
}

export function Seg<T extends string | number>({ value, options, onChange }: { value: T; options: readonly (readonly [T, string])[]; onChange: (v: T) => void }) {
  return (
    <div className={c.seg}>
      {options.map(([v, label]) => (
        <button key={String(v)} type="button" aria-pressed={value === v} onClick={() => onChange(v)}>{label}</button>
      ))}
    </div>
  );
}

export function Switch({ label, hint, checked, onChange }: { label: string; hint?: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <div className={s.field}>
      <label className={s.switch}>
        <span>
          <span className={s.label}>{label}</span>
          {hint && <><br /><span className={s.hint}>{hint}</span></>}
        </span>
        <input type="checkbox" role="switch" checked={checked} onChange={(e) => onChange(e.target.checked)} />
      </label>
    </div>
  );
}
