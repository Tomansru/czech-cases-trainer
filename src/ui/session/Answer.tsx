/** Answer controls of the exercise screen: text field, options, case / vzor picks, table inputs, reverse grid, hint button. */
import { useEffect, useRef, useState, type KeyboardEvent, type ReactNode } from 'react';
import type { CaseNo, CaseNumber, Gender, NumberKey, Supports, Vzor } from '../../domain/types';
import type { Feedback } from '../../domain/session';
import { CASES, CASE_INFO, cellKey, genderOfVzor } from '../../domain/cases';
import { PATTERNS } from '../../domain/vzory';
import { revealNext } from '../../domain/hints';
import { ru } from '../../i18n/ru';
import { Button, DiacriticKeys, GenderDot, Icon, Kbd, caseColor } from '../components';

/** Keep the focused field visible above the on-screen keyboard (visualViewport). */
function useKeepVisible(ref: React.RefObject<HTMLElement | null>) {
  useEffect(() => {
    const vv = window.visualViewport;
    if (!vv) return;
    const onResize = () => {
      const el = ref.current;
      if (el && document.activeElement === el) el.scrollIntoView({ block: 'center', behavior: 'smooth' });
    };
    vv.addEventListener('resize', onResize);
    return () => vv.removeEventListener('resize', onResize);
  }, [ref]);
}

export function AnswerField({
  value,
  onChange,
  onSubmit,
  status,
  readOnly,
  showKeys,
  autoFocus = true,
}: {
  value: string;
  onChange: (v: string) => void;
  onSubmit: () => void;
  status: '' | 'ok' | 'warn' | 'err';
  readOnly: boolean;
  showKeys: boolean;
  autoFocus?: boolean;
}) {
  const ref = useRef<HTMLInputElement>(null);
  useKeepVisible(ref);
  useEffect(() => {
    if (autoFocus && !readOnly) ref.current?.focus({ preventScroll: false });
  }, [autoFocus, readOnly]);
  return (
    <div>
      <label className="input-label" htmlFor="answer">
        {ru.session.answerLabel}
      </label>
      <input
        ref={ref}
        id="answer"
        className={`tinput ${status}`.trim()}
        lang="cs"
        type="text"
        inputMode="text"
        autoComplete="off"
        autoCapitalize="none"
        autoCorrect="off"
        spellCheck={false}
        enterKeyHint="go"
        value={value}
        readOnly={readOnly}
        aria-invalid={status === 'err' ? true : undefined}
        placeholder={ru.session.placeholder}
        onChange={(e) => onChange(e.target.value)}
        onFocus={(e) => {
          const el = e.currentTarget;
          // on phones the keyboard opens after focus: re-center once it is up
          window.setTimeout(() => el.scrollIntoView({ block: 'center', behavior: 'smooth' }), 300);
        }}
        onKeyDown={(e) => {
          if (e.key === 'Enter' && !e.nativeEvent.isComposing) {
            e.preventDefault();
            e.stopPropagation();
            if (!readOnly) onSubmit();
          }
        }}
      />
      {showKeys && !readOnly && <DiacriticKeys target={ref} />}
    </div>
  );
}

export function HintButton({ supports, level, onHint }: { supports: Supports; level: number; onHint: () => void }) {
  const r = revealNext(supports);
  if (r.gaveUp && level <= 1) return null;
  const label = r.gaveUp ? ru.giveUp : ru.session.hint;
  const what = r.gaveUp ? ru.session.giveUpWhat : r.revealed.map((k) => ru.session.supports[k]).join(` ${ru.session.and} `);
  return (
    <Button className="hint-btn" icon="bulb" onClick={onHint} title={`${label}: ${what} (H)`}>
      <span>{label}</span>
      <span className="small muted hint-what">{what}</span>
      <Kbd>H</Kbd>
    </Button>
  );
}

export function CheckRow({ disabled, onCheck, hint, label }: { disabled?: boolean; onCheck: () => void; hint?: ReactNode; label?: string }) {
  return (
    <div className="actions">
      {hint}
      <Button variant="primary" size="lg" onClick={onCheck} disabled={disabled}>
        {label ?? ru.session.check} <Kbd>Enter</Kbd>
      </Button>
    </div>
  );
}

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

const ORDER: NumberKey[] = ['sg', 'pl'];

/** E2.4 / E3.4: the 7×2 table of inputs (design `.cgrid.tgrid`). Enter → next cell (down sg, then pl). */
export function TableInputs({
  cells,
  values,
  onChange,
  result,
  showKeys,
  onDone,
}: {
  cells: string[];
  values: Record<string, string>;
  onChange: (key: string, v: string) => void;
  result: Feedback['table'] | null;
  showKeys: boolean;
  onDone: () => void;
}) {
  const refs = useRef(new Map<string, HTMLInputElement>());
  const open = new Set(cells);
  const order = ORDER.flatMap((n) => CASES.map((c) => cellKey(c, n))).filter((k) => open.has(k));
  const res = new Map(result?.cells.map((c) => [c.key, c]) ?? []);
  useEffect(() => {
    if (!result) refs.current.get(order[0])?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const onKey = (key: string) => (e: KeyboardEvent<HTMLInputElement>) => {
    if (e.key !== 'Enter' || e.nativeEvent.isComposing) return;
    e.preventDefault();
    e.stopPropagation();
    const i = order.indexOf(key);
    const nextKey = order[i + 1];
    if (nextKey) refs.current.get(nextKey)?.focus();
    else onDone();
  };
  return (
    <section className="answer card grid-card">
      <table className="cgrid tgrid">
        <thead>
          <tr>
            <th />
            <th scope="col">{ru.numberCol.sg}</th>
            <th scope="col">{ru.numberCol.pl}</th>
          </tr>
        </thead>
        <tbody>
          {CASES.map((c) => (
            <tr key={c}>
              <th scope="row" style={caseColor(c)}>
                {c}.<span className="muted ru"> {CASE_INFO[c].ruShort}</span>
              </th>
              {ORDER.map((n) => {
                const key = cellKey(c, n);
                const r = res.get(key);
                const cls = r ? (r.status === 'correct' ? 'ok' : r.status === 'diacritics' ? 'warn' : 'err') : '';
                return (
                  <td key={n}>
                    <input
                      ref={(el) => {
                        if (el) refs.current.set(key, el);
                        else refs.current.delete(key);
                      }}
                      className={cls}
                      lang="cs"
                      value={open.has(key) ? (values[key] ?? '') : ''}
                      disabled={!open.has(key)}
                      readOnly={!!result}
                      aria-label={ru.cellLabel(c, n)}
                      autoComplete="off"
                      autoCapitalize="none"
                      autoCorrect="off"
                      spellCheck={false}
                      enterKeyHint="next"
                      onChange={(e) => onChange(key, e.target.value)}
                      onKeyDown={onKey(key)}
                    />
                    {r && r.status !== 'correct' && (
                      <span className={`fix ${cls}`} lang="cs">
                        <Icon name={r.status === 'diacritics' ? 'alert' : 'cross'} size="sm" />
                        <span>{r.expected.join(' / ')}</span>
                      </span>
                    )}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      {showKeys && !result && <DiacriticKeys />}
    </section>
  );
}

/** E2.5 / E3.5: mark all cells with the given form (design `.cgrid` buttons). Arrows move, Space toggles, Enter checks. */
export function ReverseGrid({
  numbers,
  selected,
  onToggle,
  result,
  onCheck,
}: {
  numbers: NumberKey[];
  selected: Set<string>;
  onToggle: (key: string) => void;
  result: Feedback['reverse'] | null;
  onCheck: () => void;
}) {
  const refs = useRef(new Map<string, HTMLButtonElement>());
  const [focus, setFocus] = useState(cellKey(1, numbers[0]));
  const keyOf = (x: CaseNumber) => cellKey(x.case, x.number);
  const missing = new Set(result?.missing.map(keyOf) ?? []);
  const extra = new Set(result?.extra.map(keyOf) ?? []);
  const chosen = new Set(result?.chosen.map(keyOf) ?? []);
  useEffect(() => {
    if (!result) refs.current.get(focus)?.focus();
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);
  const move = (c: CaseNo, n: NumberKey, dc: number, dn: number) => {
    const ni = Math.min(numbers.length - 1, Math.max(0, numbers.indexOf(n) + dn));
    const nc = Math.min(7, Math.max(1, c + dc)) as CaseNo;
    const k = cellKey(nc, numbers[ni]);
    setFocus(k);
    refs.current.get(k)?.focus();
  };
  return (
    <section className="answer card grid-card">
      <table className="cgrid" role="grid" aria-label={ru.session.gridAsk}>
        <thead>
          <tr>
            <th />
            {numbers.map((n) => (
              <th key={n} scope="col">
                {ru.numberCol[n]}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {CASES.map((c) => (
            <tr key={c}>
              <th scope="row" style={caseColor(c)}>
                {c}.<span className="muted ru"> {CASE_INFO[c].ruShort}</span>
              </th>
              {numbers.map((n) => {
                const key = cellKey(c, n);
                const on = result ? chosen.has(key) : selected.has(key);
                let cls = '';
                let lbl: ReactNode = on ? (
                  <>
                    <Icon name="check" size="sm" />
                    <span className="sr-only">{ru.session.checked}</span>
                  </>
                ) : null;
                if (result) {
                  if (missing.has(key)) {
                    cls = 'is-miss';
                    lbl = (
                      <>
                        <Icon name="alert" size="sm" />
                        {ru.fb.missed}
                      </>
                    );
                  } else if (extra.has(key)) {
                    cls = 'is-extra';
                    lbl = (
                      <>
                        <Icon name="cross" size="sm" />
                        {ru.fb.extra}
                      </>
                    );
                  } else if (on) {
                    cls = 'is-ok';
                    lbl = (
                      <>
                        <Icon name="check" size="sm" />
                        {ru.fb.right}
                      </>
                    );
                  }
                }
                return (
                  <td key={n} role="gridcell">
                    <button
                      ref={(el) => {
                        if (el) refs.current.set(key, el);
                        else refs.current.delete(key);
                      }}
                      type="button"
                      className={cls}
                      aria-pressed={on}
                      aria-label={ru.cellLabel(c, n)}
                      disabled={!!result}
                      tabIndex={key === focus ? 0 : -1}
                      onFocus={() => setFocus(key)}
                      onClick={() => onToggle(key)}
                      onKeyDown={(e) => {
                        const k = e.key;
                        if (k === 'ArrowDown') move(c, n, 1, 0);
                        else if (k === 'ArrowUp') move(c, n, -1, 0);
                        else if (k === 'ArrowLeft') move(c, n, 0, -1);
                        else if (k === 'ArrowRight') move(c, n, 0, 1);
                        else if (k === 'Enter') {
                          e.preventDefault();
                          e.stopPropagation();
                          onCheck();
                          return;
                        } else return;
                        e.preventDefault();
                      }}
                    >
                      {lbl}
                    </button>
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="dia-note">{ru.session.gridNote}</p>
    </section>
  );
}

export function KeysNote({ from, to }: { from: number; to: number }) {
  return (
    <p className="dia-note keys-note">
      {ru.session.keysPrefix} <Kbd>{from}</Kbd>–<Kbd>{to}</Kbd>
    </p>
  );
}
