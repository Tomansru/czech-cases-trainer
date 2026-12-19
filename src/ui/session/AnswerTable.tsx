/** Table answer: the whole paradigm typed into a 7×2 grid of inputs. */
import { useEffect, useRef, type KeyboardEvent } from 'react';
import type { NumberKey } from '../../domain/types';
import type { Feedback } from '../../domain/session';
import { CASES, CASE_INFO, cellKey } from '../../domain/cases';
import { ru } from '../../i18n/ru';
import { DiacriticKeys, Icon, caseColor } from '../components';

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
