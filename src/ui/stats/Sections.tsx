import { Link } from 'react-router';
import type { Progress } from '../../domain/types';
import { currentStreak } from '../../domain/progress';
import {
  activityDays, averageAnswerMs, hardTriggers, hardWordIds, recogByCell, topConfusions, vzorPickByVzor,
} from '../../domain/screenModels';
import { CASE_INFO, CASES } from '../../domain/cases';
import { allStages } from '../../domain/stages';
import { useDictionary } from '../../app/useData';
import { ru } from '../../i18n/ru';
import c from '../screens/common.module.css';
import { cx } from '../screens/common';
import s from './stats.module.css';

const ST = ru.stats;

const pct = (x: number | null) => (x === null ? '—' : `${Math.round(x * 100)} %`);

function Bar({ value, label, color }: { value: number | null; label: string; color?: string }) {
  return (
    <span className={c.bar} role="img" aria-label={`${label}: ${pct(value)}`}>
      <span style={{ width: `${Math.round((value ?? 0) * 100)}%`, background: color }} />
    </span>
  );
}

export function StageSection({ progress }: { progress: Progress }) {
  const m = allStages(progress).map((st) => st.mastery);
  return (
    <section className={cx(c.card, c.stackSm)} aria-labelledby="stg-h">
      <h2 id="stg-h">{ST.stages}</h2>
      <ul className={s.hbars}>
        {ru.stages.map((st, i) => (
          <li key={st.id} className={s.hbar}>
            <span className={s.hbarLabel}>{st.id}. {st.title}</span>
            <Bar value={m[i]} label={`Этап ${st.id}`} />
            <b>{pct(m[i])}</b>
          </li>
        ))}
      </ul>
      <p className={cx(c.small, c.muted)}>{ST.stagesNote}</p>
    </section>
  );
}

export function RecogSection({ progress }: { progress: Progress }) {
  const rows = recogByCell(progress);
  const any = rows.some((r) => r.r.seen > 0);
  const triggers = hardTriggers(progress);
  return (
    <section className={cx(c.card, c.stack)} aria-labelledby="rec-h">
      <h2 id="rec-h">{ST.recog}</h2>
      {!any ? (
        <p className={cx(c.small, c.muted)}>{ST.recogEmpty}</p>
      ) : (
        <ul className={s.hbars}>
          {CASES.flatMap((cs) =>
            rows.filter((r) => r.case === cs).map((r) => (
              <li key={`${r.case}${r.number}`} className={s.hbar}>
                <span className={s.hbarLabel}>{r.case}. pád {r.number === 'sg' ? 'ед.' : 'мн.'}</span>
                <Bar value={r.r.accuracy} label={`${CASE_INFO[r.case].label} ${r.number === 'sg' ? 'ед.' : 'мн.'}`} color={`var(--case-${r.case})`} />
                <b>{pct(r.r.accuracy)}</b>
              </li>
            )),
          )}
        </ul>
      )}
      <h3 className={c.h3}>{ST.triggers}</h3>
      {triggers.length === 0 ? (
        <p className={cx(c.small, c.muted)}>{ST.noData}</p>
      ) : (
        <ul className={c.list}>
          {triggers.map((t) => (
            <li key={t.key}>
              <b lang="cs">{t.name}</b>
              <span className={cx(c.muted, c.small)}>{ST.triggerKind[t.kind] ?? t.kind}</span>
              <span className={c.spacer} />
              <span>ошибок {Math.round(t.wrongShare * 100)} % из {t.seen}</span>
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
    <section className={cx(c.card, c.stackSm)} aria-labelledby="pick-h">
      <h2 id="pick-h">{ST.pick}</h2>
      {rows.length === 0 ? (
        <p className={cx(c.small, c.muted)}>{ST.pickEmpty}</p>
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
          <ul className={s.hbars}>
            {rows.map(({ vzor, r }) => (
              <li key={vzor} className={s.hbar}>
                <span className={s.hbarLabel} lang="cs">{vzor}</span>
                <Bar value={r.accuracy} label={vzor} />
                <b>{pct(r.accuracy)}</b>
              </li>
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
    <section className={cx(c.card, c.stackSm)} aria-labelledby="hw-h">
      <h2 id="hw-h">{ST.hardWords}</h2>
      {hw.length === 0 ? (
        <p className={cx(c.small, c.muted)}>{ST.hardEmpty}</p>
      ) : (
        <ul className={s.chips} lang="cs">
          {hw.map((w) => {
            const noun = dict.status === 'ready' ? dict.data.byId.get(w.id) : undefined;
            return (
              <li key={w.id}>
                {noun ? (
                  <Link to={`/reference/${encodeURIComponent(noun.vzor)}`}>
                    <span>{noun.lemma}</span>
                    {noun.ru && <small lang="ru">{noun.ru}</small>}
                    <small lang="ru">×{w.wrong}</small>
                  </Link>
                ) : (
                  <span className={s.chipPlain}>
                    <span>{w.id}</span>
                    <small lang="ru">×{w.wrong}</small>
                  </span>
                )}
              </li>
            );
          })}
        </ul>
      )}
      {(hw.length > 0 || progress.starred.length > 0) && (
        <Link
          className={c.btn}
          to={`/setup/3?words=${encodeURIComponent([...new Set([...hw.map((w) => w.id), ...progress.starred])].join(','))}`}
        >
          {ST.trainHardWords}
        </Link>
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
    <section className={cx(c.card, c.stackSm)} aria-labelledby="act-h">
      <div className={c.row}>
        <h2 id="act-h">{ST.activity}</h2>
        <span className={c.spacer} />
        <span className={cx(c.muted, c.small)}>
          серия {streak} дн. (рекорд {progress.streak.best}){avg ? ` · средний ответ ${(avg / 1000).toFixed(1).replace('.', ',')} с` : ''}
        </span>
      </div>
      <div className={s.acts} role="img" aria-label={`Ответов за 30 дней: ${total}, активных дней: ${active}`}>
        {days.map((d) => (
          <i
            key={d.key}
            className={d.answers ? undefined : s.zero}
            style={{ height: `${d.answers ? Math.max(6, (d.answers / max) * 100) : 4}%` }}
            title={`${d.key}: ${d.answers}`}
          />
        ))}
      </div>
      <p className={cx(c.small, c.muted)}>Всего за период: {total} ответов, активных дней: {active} из 30.</p>
    </section>
  );
}
