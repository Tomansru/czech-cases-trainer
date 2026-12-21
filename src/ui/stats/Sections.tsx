import { Link } from 'react-router';
import type { Progress } from '../../domain/types';
import { currentStreak } from '../../domain/progress';
import {
  activityDays, averageAnswerMs, hardTriggers, hardWordIds, recogByCell, topConfusions, vzorPickByVzor,
} from '../../domain/screenModels';
import { CASE_INFO, CASES } from '../../domain/cases';
import { allStages } from '../../domain/stages';
import { useDictionary } from '../../app/useData';
import { Badge, ButtonLink, ProgressBar } from '../components';
import { ru } from '../../i18n/ru';
import { paths } from '../../app/routes';

const ST = ru.stats;

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)} %`);

/** One row of a horizontal bar chart: caption, bar, percentage. */
function HBar({ caption, value, label, color, lang }: { caption: string; value: number | null; label: string; color?: string; lang?: string }) {
  return (
    <li className="stats-hbar">
      <span className="stats-hbar-label" lang={lang}>{caption}</span>
      <ProgressBar value={value ?? 0} label={`${label}: ${pct(value)}`} color={color} height={10} />
      <b>{pct(value)}</b>
    </li>
  );
}

export function StageSection({ progress }: { progress: Progress }) {
  const m = allStages(progress).map((st) => st.mastery);
  return (
    <section className="card stack-sm" aria-labelledby="stg-h">
      <h2 id="stg-h">{ST.stages}</h2>
      <ul className="stats-hbars">
        {ru.stages.map((st, i) => (
          <HBar key={st.id} caption={`${st.id}. ${st.title}`} value={m[i]} label={ST.stageLabel(st.id)} />
        ))}
      </ul>
      <p className="small muted">{ST.stagesNote}</p>
    </section>
  );
}

export function RecogSection({ progress }: { progress: Progress }) {
  const rows = recogByCell(progress);
  const any = rows.some((r) => r.r.seen > 0);
  const triggers = hardTriggers(progress);
  return (
    <section className="card stack" aria-labelledby="rec-h">
      <h2 id="rec-h">{ST.recog}</h2>
      {!any ? (
        <p className="small muted">{ST.recogEmpty}</p>
      ) : (
        <ul className="stats-hbars">
          {CASES.flatMap((cs) =>
            rows
              .filter((r) => r.case === cs)
              .map((r) => (
                <HBar
                  key={`${r.case}${r.number}`}
                  caption={ST.recogRow(r.case, ru.number[r.number])}
                  value={r.r.accuracy}
                  label={`${CASE_INFO[r.case].label} ${ru.number[r.number]}`}
                  color={`var(--case-${r.case})`}
                />
              )),
          )}
        </ul>
      )}
      <h3>{ST.triggers}</h3>
      {triggers.length === 0 ? (
        <p className="small muted">{ST.noData}</p>
      ) : (
        <ul className="list">
          {triggers.map((t) => (
            <li key={t.key}>
              <b lang="cs">{t.name}</b>
              <span className="muted small">{ST.triggerKind[t.kind] ?? t.kind}</span>
              <span className="spacer" />
              <span>{ST.triggerErrors(Math.round(t.wrongShare * 100), t.seen)}</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  );
}

export function PickSection({ progress }: { progress: Progress }) {
  const rows = vzorPickByVzor(progress).filter((r) => r.r.seen > 0);
  const conf = topConfusions(progress, 4);
  return (
    <section className="card stack-sm" aria-labelledby="pick-h">
      <h2 id="pick-h">{ST.pick}</h2>
      {rows.length === 0 ? (
        <p className="small muted">{ST.pickEmpty}</p>
      ) : (
        <>
          {conf.length > 0 && (
            <p>
              {ST.confusions}:{' '}
              {conf.map((x, i) => (
                <span key={x.expected + x.chosen}>
                  {i > 0 && ', '}
                  <b lang="cs">{x.expected} → {x.chosen}</b> ({x.count})
                </span>
              ))}
            </p>
          )}
          <ul className="stats-hbars">
            {rows.map(({ vzor, r }) => (
              <HBar key={vzor} caption={vzor} lang="cs" value={r.accuracy} label={vzor} />
            ))}
          </ul>
        </>
      )}
    </section>
  );
}

export function HardWordsSection({ progress }: { progress: Progress }) {
  const dict = useDictionary();
  const hw = hardWordIds(progress);
  return (
    <section className="card stack-sm" aria-labelledby="hw-h">
      <h2 id="hw-h">{ST.hardWords}</h2>
      {hw.length === 0 ? (
        <p className="small muted">{ST.hardEmpty}</p>
      ) : (
        <ul className="stats-words" lang="cs">
          {hw.map((w) => {
            const noun = dict.status === 'ready' ? dict.data.byId.get(w.id) : undefined;
            return (
              <li key={w.id}>
                {noun ? (
                  <Link className="badge" to={paths.pattern(noun.vzor)}>
                    {noun.lemma}
                    {noun.ru && <small lang="ru">{noun.ru}</small>}
                    <small lang="ru">×{w.wrong}</small>
                  </Link>
                ) : (
                  <Badge>
                    {w.id}
                    <small lang="ru">×{w.wrong}</small>
                  </Badge>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {(hw.length > 0 || progress.starred.length > 0) && (
        <ButtonLink to={paths.setup(3, { words: [...new Set([...hw.map((w) => w.id), ...progress.starred])].join(',') })}>
          {ST.trainHardWords}
        </ButtonLink>
      )}
    </section>
  );
}

export function ActivitySection({ progress, today }: { progress: Progress; today: number }) {
  const days = activityDays(progress, today, 30);
  const max = Math.max(1, ...days.map((d) => d.answers));
  const total = days.reduce((a, d) => a + d.answers, 0);
  const active = days.filter((d) => d.answers > 0).length;
  const streak = currentStreak(progress, today);
  const avg = averageAnswerMs(progress);
  return (
    <section className="card stack-sm" aria-labelledby="act-h">
      <div className="row">
        <h2 id="act-h">{ST.activity}</h2>
        <span className="spacer" />
        <span className="muted small">{ST.streakLine(streak, progress.streak.best, avg ? ST.seconds(avg) : null)}</span>
      </div>
      <div className="stats-acts" role="img" aria-label={ST.activityLabel(total, active)}>
        {days.map((d) => (
          <i
            key={d.key}
            className={d.answers ? undefined : 'is-zero'}
            style={{ height: `${d.answers ? Math.max(6, (d.answers / max) * 100) : 4}%` }}
            title={ST.dayAnswers(d.key, d.answers)}
          />
        ))}
      </div>
      <p className="small muted">{ST.activityTotal(total, active)}</p>
    </section>
  );
}
