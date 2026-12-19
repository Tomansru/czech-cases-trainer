/** Reverse task: mark every cell where the given form stands. */
import { useEffect, useRef, useState, type ReactNode } from 'react';
import type { CaseNo, CaseNumber, NumberKey } from '../../domain/types';
import type { Feedback } from '../../domain/session';
import { CASES, CASE_INFO, cellKey } from '../../domain/cases';
import { ru } from '../../i18n/ru';
import { Icon, caseColor } from '../components';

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
