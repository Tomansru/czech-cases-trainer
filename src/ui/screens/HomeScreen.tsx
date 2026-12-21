/**
 * / — home (SPEC §12.2): title, the learner's actions (day plaque, resume, «Повторение на сегодня», «Работа над
 * ошибками»; on the first visit — the welcome card), roadmap 0–6, mini heat map, links to the reference.
 * The page is prerendered with the empty progress, i.e. as the first-visit view; everything that depends on
 * stored progress appears once the store has read localStorage (store.ready).
 */
import { useMemo, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import { useAppStore } from '../../app/store';
import { discardSavedSession, loadSavedSession, useAppSession } from '../../app/sessionContext';
import { allStages, recommendedStage, type StageInfo } from '../../domain/stages';
import { dueCount, todayStat } from '../../domain/mastery';
import { currentStreak, totalAnswers } from '../../domain/progress';
import { CASES, NUMBERS, VZORY, unitKey } from '../../domain/cases';
import { paths } from '../../app/routes';
import { ru } from '../../i18n/ru';
import { Badge, Button, ButtonLink, Icon, ProgressBar, Ring } from '../components';
import { useStart } from '../setup/useStart';
import { SESSION_DEFAULTS, type SessionState } from '../../domain/session';
import './screens.css';

function stageLabel(s: SessionState['config']['stage']): string {
  return s === 'review' ? ru.home.review : ru.home.stageTitle(s, ru.stages[s].title);
}

function Roadmap({ stages, rec, simple }: { stages: StageInfo[]; rec: number | null; simple?: boolean }) {
  return (
    <ol className="roadmap">
      {stages.map((s) => {
        const st = s.status === 'done' ? 'done' : s.id === rec ? 'rec' : s.status;
        const pct = Math.round(s.mastery * 100);
        const info = ru.stages[s.id];
        return (
          <li key={s.id}>
            <Link className={`card stage st-${simple ? 'new' : st}`} to={paths.stage(s.id)}>
              <span className="stage-num" aria-hidden="true">
                {st === 'done' ? <Icon name="check" /> : s.id}
              </span>
              <span className="stage-body">
                <span className="stage-top">
                  <b>{simple ? info.title : ru.home.stageTitle(s.id, info.title)}</b>
                  {!simple && (
                    <span className="stage-state">
                      {st === 'done' && <Icon name="check" size="sm" />}
                      {st === 'rec' && <Icon name="arrow" size="sm" />}
                      {ru.home.state[st]}
                    </span>
                  )}
                </span>
                <span className="muted small">{info.short}</span>
                {!simple && (
                  <>
                    <ProgressBar value={s.mastery} label={ru.home.masteredLabel(pct)} tone={st === 'done' ? 'ok' : 'primary'} />
                    <span className="muted small">{ru.home.mastered(pct)}</span>
                  </>
                )}
              </span>
            </Link>
          </li>
        );
      })}
    </ol>
  );
}

export default function HomeScreen() {
  const { progress, settings, today, ready } = useAppStore();
  const session = useAppSession();
  const start = useStart();
  const navigate = useNavigate();
  const [discarded, setDiscarded] = useState(false);
  // the interrupted session saved in localStorage (read only once the store is ready: not during hydration)
  const saved = useMemo(
    () => (ready && !discarded && !session.active ? loadSavedSession() : null),
    [ready, discarded, session.active],
  );
  const [reviewMsg, setReviewMsg] = useState<string | null>(null);

  const stages = useMemo(() => allStages(progress), [progress]);
  const rec = recommendedStage(stages);
  const due = dueCount(progress, today);
  const day = todayStat(progress, today);
  const streak = currentStreak(progress, today);
  const firstRun = totalAnswers(progress) === 0 && !saved && !session.active;
  const dictReady = session.dictState.status === 'ready';
  const hard = Object.entries(progress.hardWords).sort((a, b) => b[1].wrong - a[1].wrong);
  const hardNames = hard
    .slice(0, 4)
    .map(([id]) => (dictReady && session.dictState.status === 'ready' ? session.dictState.data.byId.get(id)?.lemma ?? id : id))
    .join(', ');

  const startReview = () => {
    const r = start({ stage: 'review' });
    if (r) setReviewMsg(ru.empty[r]);
  };
  const startErrors = () => {
    const r = start({ stage: 3, wordIds: hard.map(([id]) => id), vocab: 'all', length: Math.min(20, Math.max(10, hard.length * 2)) });
    if (r) setReviewMsg(ru.empty[r]);
  };
  const resume = () => {
    if (session.active) {
      navigate(paths.session);
      return;
    }
    if (!saved) return;
    session.restore({ ...saved, progress } as SessionState);
    navigate(paths.session);
  };
  const discard = () => {
    discardSavedSession();
    setDiscarded(true);
  };

  const resumeState = session.active ? session.state : saved;

  const header = (
    <header className="home-head">
      <h1>{ru.home.title}</h1>
      <p className="muted small">{ru.home.lede}</p>
    </header>
  );

  if (firstRun) {
    return (
      <main className="container" id="main">
        {header}
        {/* until storage is read, a returning learner (index.html sets data-returning) does not see this card */}
        <section className={ready ? 'card stack' : 'card stack home-welcome-pending'}>
          <p>{ru.home.welcome1}</p>
          <p>{ru.home.welcome2}</p>
          <p className="muted">{ru.home.welcome3}</p>
          <Button variant="primary" size="lg" block onClick={() => start({ stage: 0 })}>
            {ru.home.welcomeStart} <Icon name="arrow" />
          </Button>
        </section>
        <h2 className="section-title">{ru.home.roadmap}</h2>
        <Roadmap stages={stages} rec={null} simple />
        <HomeAbout />
      </main>
    );
  }

  const goal = settings.dailyGoal;
  const reviewDisabled = !dictReady;
  return (
    <main className="container" id="main">
      {header}
      <section className="card day" aria-label={ru.home.todayLabel}>
        <Ring done={day.answers} goal={goal} />
        <div className="stack-sm">
          <h2 className="day-title">{ru.home.today(day.answers, goal)}</h2>
          <p className="muted small">{ru.home.streakAcc(streak, day.answers ? Math.round(day.accuracy * 100) : null)}</p>
        </div>
      </section>

      {resumeState && resumeState.task && (
        <section className="card resume" aria-label={ru.home.resume}>
          <Icon name="play" />
          <span className="resume-text">
            <b>{ru.home.resume}</b>
            <span className="muted small">
              {ru.home.resumeSub(stageLabel(resumeState.config.stage), resumeState.mainAnswered, resumeState.length)}
            </span>
          </span>
          {!session.active && (
            <Button variant="ghost" onClick={discard}>
              {ru.home.discard}
            </Button>
          )}
          <Button variant="primary" onClick={resume}>
            {ru.home.resumeBtn}
          </Button>
        </section>
      )}

      {due > 0 ? (
        <button type="button" className="btn btn-primary btn-hero" onClick={startReview} disabled={reviewDisabled}>
          <Icon name="repeat" />
          <span className="hero-text">
            <span>{ru.home.review}</span>
            <small>{reviewDisabled ? ru.loadingDict : ru.home.reviewSub(Math.min(due, SESSION_DEFAULTS.length))}</small>
          </span>
          <span className="count" aria-label={ru.home.reviewCount(due)}>
            {due}
          </span>
        </button>
      ) : (
        <ButtonLink to={paths.stage(rec)} variant="primary" className="btn-hero">
          <Icon name="arrow" />
          <span className="hero-text">
            <span>{ru.home.continueStage(rec, ru.stages[rec].title)}</span>
            <small>{ru.home.nothingDue}</small>
          </span>
        </ButtonLink>
      )}
      {reviewMsg && (
        <p className="small muted" role="status">
          {reviewMsg}
        </p>
      )}

      {hard.length > 0 && (
        <button type="button" className="card card-link errors-card" onClick={startErrors} disabled={!dictReady}>
          <Badge tone="err">
            <Icon name="cross" size="sm" /> {hard.length}
          </Badge>
          <span className="errors-text">
            <b>{ru.home.errors}</b>
            <span className="muted small">{ru.home.errorsSub(hardNames + (hard.length > 4 ? '…' : ''))}</span>
          </span>
          <Icon name="arrow" />
        </button>
      )}

      <h2 className="section-title">
        {ru.home.roadmap}
        <Link className="small" to={paths.stage(rec)}>
          {ru.home.continueShort(rec)}
        </Link>
      </h2>
      <Roadmap stages={stages} rec={rec} />

      <Link className="card card-link" to={paths.stats} aria-label={ru.home.heatLabel}>
        <div className="row">
          <b>{ru.home.heat}</b>
          <span className="spacer" />
          <span className="muted small">{ru.nav.stats}</span>
          <Icon name="arrow" size="sm" />
        </div>
        <div className="mini-heat" aria-hidden="true">
          {VZORY.map((v) =>
            NUMBERS.flatMap((n) => CASES.map((c) => <i key={`${v}${n}${c}`} className={`h${progress.units.pattern[unitKey(v, c, n)]?.box ?? 0}`} />)),
          )}
        </div>
      </Link>
      <HomeAbout />
    </main>
  );
}

/** Who the trainer is for + links to the reference pages (the same for every visitor). */
function HomeAbout() {
  return (
    <section className="home-about" aria-labelledby="home-ref">
      <h2 className="section-title" id="home-ref">
        {ru.home.refTitle}
      </h2>
      <ul className="list card">
        <li>
          <Link to={paths.reference}>{ru.home.refPatterns}</Link>
          <span className="small" lang="cs">
            {VZORY.map((v, i) => (
              <span key={v}>
                {i > 0 && ', '}
                <Link to={paths.pattern(v)}>{v}</Link>
              </span>
            ))}
          </span>
        </li>
        <li>
          <b>{ru.home.refCases}</b>
          <span className="small">
            {CASES.map((c, i) => (
              <span key={c}>
                {i > 0 && ', '}
                <Link to={paths.case(c)}>{c}. pád</Link>
              </span>
            ))}
          </span>
        </li>
        <li>
          <Link to={paths.consonants}>{ru.home.refConsonants}</Link>
        </li>
      </ul>
      <p className="small muted">{ru.home.forWhom}</p>
    </section>
  );
}
