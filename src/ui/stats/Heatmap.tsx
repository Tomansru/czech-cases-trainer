import { useRef, useState, type KeyboardEvent } from 'react';
import { Link } from 'react-router';
import type { CaseNo, NumberKey, Progress, Vzor } from '../../domain/types';
import { CASES, CASE_INFO, GENDERS, NUMBERS, VZORY_BY_GENDER } from '../../domain/cases';
import { daysUntilDue, heatCell, layerMastery, type StatsLayer } from '../../domain/screenModels';
import c from '../screens/common.module.css';
import { GENDER_DOT, cx } from '../screens/common';
import { ru } from '../../i18n/ru';
import s from './stats.module.css';

const ST = ru.stats;

const ROWS: Vzor[] = GENDERS.flatMap((g) => VZORY_BY_GENDER[g]);
const COLS: { case: CaseNo; number: NumberKey }[] = NUMBERS.flatMap((n) => CASES.map((cs) => ({ case: cs, number: n })));
const NUM_RU: Record<NumberKey, string> = { sg: 'ед. ч.', pl: 'мн. ч.' };
const BOX_CLASS = [s.h0, s.h1, s.h2, s.h3, s.h4, s.h5];

interface Sel { vzor: Vzor; case: CaseNo; number: NumberKey }

export function Heatmap({ progress, today }: { progress: Progress; today: number }) {
  const [layer, setLayer] = useState<StatsLayer>('apply');
  const [sel, setSel] = useState<Sel | null>(null);
  const [focus, setFocus] = useState<[number, number]>([0, 0]);
  const tableRef = useRef<HTMLTableElement>(null);

  const move = (r: number, col: number) => {
    const nr = Math.max(0, Math.min(ROWS.length - 1, r));
    const nc = Math.max(0, Math.min(COLS.length - 1, col));
    setFocus([nr, nc]);
    tableRef.current?.querySelector<HTMLButtonElement>(`[data-rc="${nr}-${nc}"]`)?.focus();
  };
  const onKey = (e: KeyboardEvent, r: number, col: number) => {
    const d: Record<string, [number, number]> = { ArrowUp: [-1, 0], ArrowDown: [1, 0], ArrowLeft: [0, -1], ArrowRight: [0, 1] };
    if (e.key === 'Home') { e.preventDefault(); move(r, 0); return; }
    if (e.key === 'End') { e.preventDefault(); move(r, COLS.length - 1); return; }
    const m = d[e.key];
    if (m) { e.preventDefault(); move(r + m[0], col + m[1]); }
  };

  const cell = sel ? heatCell(progress, layer, sel.vzor, sel.case, sel.number) : null;
  const due = cell ? daysUntilDue(cell, today) : null;

  return (
    <section className={cx(c.card, c.stack)} aria-labelledby="heat-h">
      <div className={c.row}>
        <h2 id="heat-h">{ST.heat}</h2>
        <span className={c.spacer} />
        <div className={c.seg} role="group" aria-label={ST.heatLayer}>
          <button type="button" aria-pressed={layer === 'pattern'} onClick={() => setLayer('pattern')}>{ST.layerPattern}</button>
          <button type="button" aria-pressed={layer === 'apply'} onClick={() => setLayer('apply')}>{ST.layerApply}</button>
        </div>
      </div>
      <p className={cx(c.small, c.muted)}>
        Освоено {Math.round(layerMastery(progress, layer) * 100)} % клеток (коробка 4 и выше).
      </p>

      <div className={s.heatWrap}>
        <table className={s.heat} ref={tableRef}>
          <caption className={c.srOnly}>Коробка Лейтнера для каждого образца, падежа и числа</caption>
          <thead>
            <tr>
              <td />
              <th colSpan={7} scope="colgroup" className={s.grpH}>{ST.sg}</th>
              <td className={s.gap} />
              <th colSpan={7} scope="colgroup" className={s.grpH}>{ST.pl}</th>
            </tr>
            <tr>
              <td />
              {COLS.map((col, i) => (
                <th key={i} scope="col" className={i === 7 ? s.afterGap : undefined} aria-label={`${col.case}. pád, ${NUM_RU[col.number]}`}>
                  {col.case}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((v, r) => (
              <tr key={v}>
                <th scope="row">
                  <span className={s.rowHead}>
                    <span className={cx(c.gdot, GENDER_DOT[genderOf(v)])} aria-hidden="true" />
                    <span lang="cs">{v}</span>
                  </span>
                </th>
                {COLS.map((col, ci) => {
                  const hc = heatCell(progress, layer, v, col.case, col.number);
                  const pressed = sel?.vzor === v && sel.case === col.case && sel.number === col.number;
                  return (
                    <td key={ci} className={ci === 7 ? s.afterGap : undefined}>
                      <button
                        type="button"
                        data-rc={`${r}-${ci}`}
                        className={BOX_CLASS[hc.box]}
                        aria-pressed={pressed}
                        tabIndex={focus[0] === r && focus[1] === ci ? 0 : -1}
                        aria-label={`${v}, ${col.case}. pád, ${NUM_RU[col.number]}: ${ST.boxName[hc.box]}`}
                        onFocus={() => setFocus([r, ci])}
                        onKeyDown={(e) => onKey(e, r, ci)}
                        onClick={() => setSel(pressed ? null : { vzor: v, case: col.case, number: col.number })}
                      >
                        {hc.box}
                      </button>
                    </td>
                  );
                })}
              </tr>
            ))}
          </tbody>
        </table>
      </div>

      <div className={s.legend} aria-label={ST.legendTitle}>
        <span>{ST.legendTitle}:</span>
        {BOX_CLASS.map((cls, i) => (
          <span key={i} className={s.legendItem}>
            <i className={cx(s.sw, cls)}>{i}</i>
            {i === 0 && ST.legend0}
            {i === 5 && ST.legend5}
          </span>
        ))}
      </div>

      {cell && sel ? (
        <div className={cx(c.card, s.cellCard, c.stackSm)} role="region" aria-label="Выбранная клетка" aria-live="polite">
          <div className={c.row}>
            <b lang="cs">{cell.vzor}</b>
            <span>· {CASE_INFO[cell.case].label}, {NUM_RU[cell.number]}</span>
            <span className={c.spacer} />
            <button type="button" className={cx(c.btn, s.iconBtn)} onClick={() => setSel(null)} aria-label={ST.cellClose}>×</button>
          </div>
          {cell.seen === 0 ? (
            <p className={c.small}>Эту клетку вы ещё не тренировали.</p>
          ) : (
            <dl className={s.facts}>
              <div><dt>Коробка</dt><dd>{cell.box}</dd></div>
              <div><dt>Точность</dt><dd>{Math.round((cell.accuracy ?? 0) * 100)} %</dd></div>
              <div><dt>Ответов</dt><dd>{cell.seen} (верно {cell.correct}, ошибок {cell.wrong})</dd></div>
              <div><dt>Подряд верно</dt><dd>{cell.unit?.streak ?? 0}</dd></div>
              <div><dt>Повторить</dt><dd>{due === null ? '—' : due <= 0 ? 'сегодня' : `через ${due} дн.`}</dd></div>
              {cell.unit?.rtEma ? <div><dt>Время ответа</dt><dd>{(cell.unit.rtEma / 1000).toFixed(1).replace('.', ',')} с</dd></div> : null}
            </dl>
          )}
          <Link
            className={cx(c.btn, c.btnPrimary)}
            to={`/setup/${layer === 'pattern' ? 2 : 3}?vzor=${encodeURIComponent(cell.vzor)}&case=${cell.case}&number=${cell.number}`}
          >
            {ST.cellTrain}
          </Link>
        </div>
      ) : (
        <p className={cx(c.small, c.muted)}>{ST.heatHint}</p>
      )}
    </section>
  );
}

function genderOf(v: Vzor) {
  return GENDERS.find((g) => VZORY_BY_GENDER[g].includes(v))!;
}
