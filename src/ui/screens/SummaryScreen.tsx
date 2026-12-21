/** /summary — session results (SPEC §12.5, design «Итог»). */
import { useState } from 'react';
import { useNavigate } from 'react-router';
import type { CellRef } from '../../domain/types';
import type { SessionConfig } from '../../domain/session';
import { changedSupportName } from '../../domain/hints';
import { unitKey } from '../../domain/cases';
import { useAppSession } from '../../app/sessionContext';
import { ru } from '../../i18n/ru';
import { Badge, BoxNum, Button, ButtonLink, Icon } from '../components';
import { useStart } from '../setup/useStart';
import './screens.css';
import { paths } from '../../app/routes';

function mmss(ms: number): string {
  const s = Math.round(ms / 1000);
  return `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')}`;
}

function scopeName(scope: string): string {
  const [, rest] = scope.split(':');
  return rest === 'all' ? ru.stage.all : rest in ru.gender ? ru.gender[rest as 'ma'].code : rest;
}

export default function SummaryScreen() {
  const session = useAppSession();
  const navigate = useNavigate();
  const start = useStart();
  const [msg, setMsg] = useState<string | null>(null);
  const s = session.state;
  const sum = session.summary;

  if (!s || !sum) {
    return (
      <main className="container" id="main">
        <div className="page-title">
          <h1>{ru.summary.title}</h1>
        </div>
        <p className="muted">{ru.summary.empty}</p>
        <ButtonLink to={paths.home} variant="primary">
          {ru.summary.home}
        </ButtonLink>
      </main>
    );
  }

  const cfg = s.config;
  const stageTitle = cfg.stage === 'review' ? ru.home.review : ru.home.stageTitle(cfg.stage, ru.stages[cfg.stage].title);
  const run = (config: SessionConfig) => {
    setMsg(null);
    const r = start(config);
    if (r) setMsg(ru.empty[r]);
  };
  const again = () => {
    const { seed: _seed, ...rest } = cfg;
    void _seed;
    run(rest);
  };
  const cellsConfig = (cells: CellRef[], pattern: boolean): SessionConfig => ({
    stage: pattern ? 2 : 3,
    cells,
    vzory: [...new Set(cells.map((c) => c.vzor))],
    vocab: 'all',
    length: 10,
  });
  const repeatMistakes = () => {
    if (sum.pendingErrors > 0) {
      session.repeatErrors();
      navigate(paths.session);
      return;
    }
    const withCells = sum.mistakes.filter((m) => m.cell && m.layer);
    if (withCells.length === 0) return again();
    const seen = new Set<string>();
    const cells: CellRef[] = [];
    for (const m of withCells) {
      const k = unitKey(m.cell!.vzor, m.cell!.case, m.cell!.number);
      if (!seen.has(k)) {
        seen.add(k);
        cells.push(m.cell!);
      }
    }
    run(cellsConfig(cells, withCells.every((m) => m.layer === 'pattern')));
  };

  return (
    <main className="container" id="main">
      <div className="page-title">
        <h1>{ru.summary.title}</h1>
        <span className="muted small">
          {stageTitle} · {ru.summary.tasks(sum.answered)}
        </span>
      </div>
      <div className="kpis">
        <div className="card kpi">
          <b>
            {sum.correct} / {sum.answered}
          </b>
          <small>{ru.summary.accuracy(Math.round(sum.accuracy * 100))}</small>
        </div>
        <div className="card kpi">
          <b>{mmss(sum.durationMs)}</b>
          <small>{ru.summary.time}</small>
        </div>
        <div className="card kpi">
          <b>{sum.bestStreak}</b>
          <small>{ru.summary.bestStreak}</small>
        </div>
      </div>

      <section className="card stack-sm">
        <h2>{ru.summary.changes}</h2>
        <p>
          {ru.summary.advanced} <b>{sum.advanced}</b> · {ru.summary.regressed} <b>{sum.regressed}</b> · {ru.summary.mastered}{' '}
          <b>{sum.newlyMastered}</b>
        </p>
        {sum.levelChanges.map((lc, i) => (
          <p className="row" key={i}>
            <Icon name="arrow" size="sm" /> {ru.summary.level} <span lang="cs">{scopeName(lc.scope)}</span> <Badge>L{lc.from}</Badge> →{' '}
            <Badge tone="primary">L{lc.to}</Badge>
            <span className="muted small">
              {lc.direction === 'up' ? ru.summary.removed(changedSupportName(lc.from, lc.to)) : ru.summary.returned(changedSupportName(lc.from, lc.to))}
            </span>
          </p>
        ))}
      </section>

      <section className="card">
        <div className="row">
          <h2>{ru.summary.mistakes}</h2>
          <span className="spacer" />
          {sum.mistakes.length > 0 && (
            <Button icon="repeat" onClick={repeatMistakes}>
              {ru.summary.repeatMistakes}
            </Button>
          )}
        </div>
        {sum.mistakes.length === 0 ? (
          <p className="muted">{ru.summary.noMistakes}</p>
        ) : (
          <ul className="list">
            {sum.mistakes.map((m, i) => (
              <li key={i}>
                <span className="grow" lang="cs">
                  {ru.tasks.mistakeText(m.prompt, m.exercise)}
                </span>
                {m.yourAnswer && (
                  <span className="strike" lang="cs">
                    {m.yourAnswer}
                  </span>
                )}
                <Icon name="arrow" size="sm" />
                <b lang="cs">{m.expected}</b>
              </li>
            ))}
          </ul>
        )}
      </section>

      {sum.weakCells.length > 0 && (
        <section className="card">
          <h2>{ru.summary.weak}</h2>
          <ul className="list">
            {sum.weakCells.map((w, i) => (
              <li key={i}>
                <BoxNum box={s.progress.units[w.layer][unitKey(w.cell.vzor, w.cell.case, w.cell.number)]?.box ?? 0} />
                <span className="grow">
                  <b lang="cs">{w.cell.vzor}</b> · {ru.cellLabel(w.cell.case, w.cell.number)}
                </span>
                <Button variant="ghost" onClick={() => run(cellsConfig([w.cell], w.layer === 'pattern'))}>
                  {ru.summary.trainCell} <Icon name="arrow" size="sm" />
                </Button>
              </li>
            ))}
          </ul>
        </section>
      )}

      {msg && (
        <p className="small start-note err" role="status">
          {msg}
        </p>
      )}
      <div className="row">
        <Button variant="primary" size="lg" className="grow" onClick={again}>
          {ru.summary.again}
        </Button>
        <ButtonLink to={paths.home} size="lg" className="grow">
          {ru.summary.home}
        </ButtonLink>
      </div>
    </main>
  );
}
