/** Choice answers: option list, case picks, vzor picks. */
import { type ReactNode } from 'react';
import type { CaseNo, Gender, Vzor } from '../../domain/types';
import { CASES, CASE_INFO, genderOfVzor } from '../../domain/cases';
import { PATTERNS } from '../../domain/vzory';
import { ru } from '../../i18n/ru';
import { GenderDot, Icon, caseColor } from '../components';

type Mark = 'ok' | 'err' | 'dim' | '';

/** Vertical option list (design `.opts` / `.opt`), keys 1–N. */
export function OptionList({
  options,
  answered,
  marks,
  onPick,
  two,
  small,
  lang,
  label,
}: {
  options: { id: string; label: ReactNode; sub?: ReactNode }[];
  answered: boolean;
  marks?: Record<string, Mark>;
  onPick: (id: string) => void;
  two?: boolean;
  small?: boolean;
  lang?: string;
  label: string;
}) {
  return (
    <div className={`opts${two ? ' two' : ''}`} role="group" aria-label={label}>
      {options.map((o, i) => {
        const m = marks?.[o.id] ?? (answered ? 'dim' : '');
        return (
          <button
            key={o.id}
            type="button"
            className={`opt${small ? ' opt-sm' : ''}${m ? ` is-${m}` : ''}`}
            disabled={answered}
            onClick={() => onPick(o.id)}
          >
            <span className="num" aria-hidden="true">
              {i + 1}
            </span>
            <span lang={lang}>{o.label}</span>
            {m === 'ok' ? (
              <span className="mark">
                <Icon name="check" size="sm" /> {ru.fb.right}
              </span>
            ) : m === 'err' ? (
              <span className="mark">
                <Icon name="cross" size="sm" /> {ru.fb.yourChoice}
              </span>
            ) : o.sub ? (
              <span className="sub">{o.sub}</span>
            ) : null}
          </button>
        );
      })}
    </div>
  );
}

/** 7 case buttons (design `.pick` with the case color), keys 1–7. */
export function CasePicks({
  answered,
  marks,
  onPick,
  disabled,
}: {
  answered: boolean;
  marks?: Partial<Record<CaseNo, Mark>>;
  onPick: (c: CaseNo) => void;
  disabled?: boolean;
}) {
  return (
    <div className="picks" role="group" aria-label={ru.setup.cases}>
      {CASES.map((c) => {
        const m = marks?.[c] ?? '';
        return (
          <button
            key={c}
            type="button"
            className={`pick case${m && m !== 'dim' ? ` is-${m}` : ''}`}
            style={caseColor(c)}
            disabled={answered || disabled}
            onClick={() => onPick(c)}
          >
            <span className="k" aria-hidden="true">
              {c}
            </span>
            <b>{c}. pád</b>
            <small>{CASE_INFO[c].ru}</small>
          </button>
        );
      })}
    </div>
  );
}

/** Vzor picks (stage 6 step 1): one gender group with keys, or all 14 grouped by gender. */
export function VzorPicks({
  options,
  answered,
  chosen,
  correct,
  onPick,
}: {
  options: Vzor[];
  answered: boolean;
  chosen?: string;
  correct?: string;
  onPick: (v: Vzor) => void;
}) {
  const groups = new Map<Gender, Vzor[]>();
  for (const v of options) {
    const g = genderOfVzor(v);
    groups.set(g, [...(groups.get(g) ?? []), v]);
  }
  const single = groups.size === 1;
  let idx = 0;
  return (
    <div>
      {[...groups.entries()].map(([g, list]) => (
        <div className="pick-group" key={g}>
          {!single && (
            <div className="g-head">
              <GenderDot gender={g} />
              {ru.gender[g].code} · {ru.gender[g].ru}
            </div>
          )}
          <div className="picks">
            {list.map((v) => {
              const i = ++idx;
              const cls = answered ? (v === correct ? ' is-ok' : v === chosen ? ' is-err' : '') : '';
              return (
                <button key={v} type="button" className={`pick${cls}`} disabled={answered} onClick={() => onPick(v)}>
                  {single && (
                    <span className="k" aria-hidden="true">
                      {i}
                    </span>
                  )}
                  <b lang="cs">{v}</b>
                  {single && <small>{PATTERNS[v].rule.replace(/\s*\([^)]*\)/g, '')}</small>}
                </button>
              );
            })}
          </div>
        </div>
      ))}
    </div>
  );
}
