import { useRef, useState, type KeyboardEvent } from 'react';
import type { CaseNo, NumberKey, Progress, Vzor } from '../../domain/types';
import { CASES, CASE_INFO, GENDERS, NUMBERS, VZORY_BY_GENDER } from '../../domain/cases';
import { daysUntilDue, heatCell, layerMastery, type StatsLayer } from '../../domain/screenModels';
import { PATTERNS } from '../../domain/vzory';
import { BoxNum, ButtonLink, GenderDot, IconButton, Segmented } from '../components';
import { ru } from '../../i18n/ru';
import { paths } from '../../app/routes';

const ST = ru.stats;

const ROWS: Vzor[] = GENDERS.flatMap((g) => VZORY_BY_GENDER[g]);
const COLS: { case: CaseNo; number: NumberKey }[] = NUMBERS.flatMap((n) => CASES.map((cs) => ({ case: cs, number: n })));
const BOXES = [0, 1, 2, 3, 4, 5] as const;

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
    <section className="card stack" aria-labelledby="heat-h">
      <div className="row">
        <h2 id="heat-h">{ST.heat}</h2>
        <span className="spacer" />
        <Segmented<StatsLayer>
          label={ST.heatLayer}
          value={layer}
          onChange={setLayer}
          options={[
            { value: 'pattern', label: ST.layerPattern },
            { value: 'apply', label: ST.layerApply },
          ]}
        />
      </div>
      <p className="small muted">{ST.layerMastered(Math.round(layerMastery(progress, layer) * 100))}</p>

      <div className="stats-heat-wrap">
        <table className="stats-heat" ref={tableRef}>
          <caption className="sr-only">{ST.heatCaption}</caption>
          <thead>
            <tr>
              <td />
              <th colSpan={7} scope="colgroup" className="stats-heat-group">{ru.numberCol.sg}</th>
              <th colSpan={7} scope="colgroup" className="stats-heat-group stats-heat-gap">{ru.numberCol.pl}</th>
            </tr>
            <tr>
              <td />
              {COLS.map((col, i) => (
                <th key={i} scope="col" className={i === 7 ? 'stats-heat-gap' : undefined} aria-label={ST.cellName(col.case, ru.numberCol[col.number])}>
                  {col.case}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {ROWS.map((v, r) => (
              <tr key={v}>
                <th scope="row">
                  <span className="stats-heat-row">
                    <GenderDot gender={PATTERNS[v].gender} />
                    <span lang="cs">{v}</span>
                  </span>
                </th>
                {COLS.map((col, ci) => {
                  const hc = heatCell(progress, layer, v, col.case, col.number);
                  const pressed = sel?.vzor === v && sel.case === col.case && sel.number === col.number;
                  return (
                    <td key={ci} className={ci === 7 ? 'stats-heat-gap' : undefined}>
                      <button
                        type="button"
                        data-rc={`${r}-${ci}`}
                        className={`h${hc.box}`}
                        aria-pressed={pressed}
                        tabIndex={focus[0] === r && focus[1] === ci ? 0 : -1}
                        aria-label={ST.heatCellLabel(v, ST.cellName(col.case, ru.numberCol[col.number]), ST.boxName[hc.box])}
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

      <div className="stats-legend" role="group" aria-label={ST.legendTitle}>
        <span>{ST.legendTitle}:</span>
        {BOXES.map((b) => (
          <span key={b} className="stats-legend-item">
            <BoxNum box={b} title={ST.boxName[b]} />
            {b === 0 && ST.legend0}
            {b === 5 && ST.legend5}
          </span>
        ))}
      </div>

      {cell && sel ? (
        <div className="card stack-sm stats-cell" role="region" aria-label={ST.cellRegion} aria-live="polite">
          <div className="row">
            <b lang="cs">{cell.vzor}</b>
            <span>
              · {CASE_INFO[cell.case].label}, {ru.numberCol[cell.number]}
            </span>
            <span className="spacer" />
            <IconButton icon="close" label={ru.close} onClick={() => setSel(null)} />
          </div>
          {cell.seen === 0 ? (
            <p className="small">{ST.cellUnseen}</p>
          ) : (
            <dl className="stats-facts">
              <div><dt>{ST.facts.box}</dt><dd>{cell.box}</dd></div>
              <div><dt>{ST.facts.accuracy}</dt><dd>{Math.round((cell.accuracy ?? 0) * 100)} %</dd></div>
              <div><dt>{ST.facts.answers}</dt><dd>{ST.answersDetail(cell.seen, cell.correct, cell.wrong)}</dd></div>
              <div><dt>{ST.facts.streak}</dt><dd>{cell.unit?.streak ?? 0}</dd></div>
              <div><dt>{ST.facts.due}</dt><dd>{due === null ? '—' : ST.dueIn(due)}</dd></div>
              {cell.unit?.rtEma ? <div><dt>{ST.facts.rt}</dt><dd>{ST.seconds(cell.unit.rtEma)}</dd></div> : null}
            </dl>
          )}
          <ButtonLink
            variant="primary"
            to={paths.setup(layer === 'pattern' ? 2 : 3, { vzor: cell.vzor, case: cell.case, number: cell.number })}
          >
            {ST.cellTrain}
          </ButtonLink>
        </div>
      ) : (
        <p className="small muted">{ST.heatHint}</p>
      )}
    </section>
  );
}
