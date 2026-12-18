/** Badges: gender / vzor / case / number / trigger / hidden support (design: `.badge`). */
import type { CSSProperties, ReactNode } from 'react';
import type { CaseNo, Gender, NumberKey, Vzor } from '../../domain/types';
import { CASE_INFO } from '../../domain/cases';
import { ru } from '../../i18n/ru';

export type BadgeTone = 'default' | 'exc' | 'err' | 'ok' | 'primary';

export function Badge({
  tone = 'default',
  className,
  children,
  title,
  style,
}: {
  tone?: BadgeTone;
  className?: string;
  children: ReactNode;
  title?: string;
  style?: CSSProperties;
}) {
  const cls = ['badge', tone !== 'default' ? `badge--${tone}` : '', className ?? ''].filter(Boolean).join(' ');
  return (
    <span className={cls} title={title} style={style}>
      {children}
    </span>
  );
}

export function GenderDot({ gender }: { gender: Gender }) {
  return <span className={`gdot gdot--${gender}`} aria-hidden="true" />;
}

/** «■ Ma · муж. одуш.» — color + code + caption (never color alone). */
export function GenderBadge({ gender, short = false }: { gender: Gender; short?: boolean }) {
  const g = ru.gender[gender];
  return (
    <span className={`badge badge--${gender}`}>
      <GenderDot gender={gender} />
      <b>{g.code}</b>
      {!short && <> · {g.ru}</>}
    </span>
  );
}

export function VzorBadge({ vzor }: { vzor: Vzor }) {
  return (
    <span className="badge badge--vzor">
      vzor: <b lang="cs">{vzor}</b>
    </span>
  );
}

/** CSS custom property with the case color (for `.badge--case`, table rows, picks). */
export function caseColor(c: CaseNo): CSSProperties {
  return { ['--cc' as string]: `var(--case-${c})` } as CSSProperties;
}

/** «▌2. pád · род.» — the color strip is decorative, the number carries the meaning. */
export function CaseBadge({ c, number }: { c: CaseNo; number?: NumberKey }) {
  return (
    <span className="badge badge--case" style={caseColor(c)}>
      <b>{c}. pád</b> · {CASE_INFO[c].ruShort}
      {number && <> · {ru.number[number]}</>}
    </span>
  );
}

export function NumberBadge({ number }: { number: NumberKey }) {
  return <span className="badge">{ru.numberFull[number]}</span>;
}

export function TriggerBadge({ children }: { children: ReactNode }) {
  return (
    <span className="badge badge--trigger" lang="cs">
      <b>{children}</b>
    </span>
  );
}

/** Dashed «образец: ?» — a support that this level removed (the user decides it). */
export function HiddenBadge({ label }: { label: string }) {
  return <span className="badge badge--hidden">{label}: ?</span>;
}
