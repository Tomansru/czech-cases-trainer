/** /stage/:id — stage page (SPEC §12.3, design #/stage/:id): goal, theory, sub-sections with progress, exercise list. */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router';
import type { ExerciseId, Gender, Vzor } from '../../domain/types';
import type { SessionConfig } from '../../domain/session';
import type { StageId } from '../../domain/generators';
import { isE15Available } from '../../domain/generators';
import { GENDERS, VZORY_BY_GENDER } from '../../domain/cases';
import { PATTERNS } from '../../domain/vzory';
import { vzorMastery, vzorUnitKeys } from '../../domain/mastery';
import { stageInfo } from '../../domain/stages';
import { useAppStore } from '../../app/store';
import { useAppSession } from '../../app/sessionContext';
import { ru } from '../../i18n/ru';
import { Badge, Button, ButtonLink, GenderDot, Icon, ProgressBar, Tabs } from '../components';
import { useStart } from '../setup/useStart';
import './screens.css';

type Tab = Gender | 'all';

const EXERCISES: Record<StageId, { code: string; ex: ExerciseId | 'auto' | 'exam' | 'view' }[]> = {
  0: [{ code: 'E0.1', ex: 'E0.1' }, { code: 'E0.2', ex: 'E0.2' }, { code: 'E0.3', ex: 'E0.3' }],
  1: [{ code: 'E1.1', ex: 'E1.1' }, { code: 'E1.2', ex: 'E1.2' }, { code: 'E1.3', ex: 'E1.3' }, { code: 'E1.4', ex: 'E1.4' }, { code: 'E1.5', ex: 'E1.5' }],
  2: [{ code: 'E2.1', ex: 'view' }, { code: 'E2.2', ex: 'E2.2' }, { code: 'E2.3', ex: 'E2.3' }, { code: 'E2.4', ex: 'E2.4' }, { code: 'E2.5', ex: 'E2.5' }],
  3: [{ code: 'E3.1', ex: 'E3.1' }, { code: 'E3.2', ex: 'E3.2' }, { code: 'E3.3', ex: 'E3.3' }, { code: 'E3.4', ex: 'E3.4' }, { code: 'E3.5', ex: 'E3.5' }],
  4: [{ code: 'E3.1', ex: 'E3.1' }, { code: 'E3.2', ex: 'E3.2' }, { code: 'E3.5', ex: 'E3.5' }, { code: 'E4.1', ex: 'E4.1' }],
  5: [{ code: 'E5.1', ex: 'E5.1' }, { code: 'E5.2', ex: 'E5.2' }, { code: 'E5.3', ex: 'E5.3' }, { code: 'E5.4', ex: 'E5.4' }],
  6: [{ code: 'L4–L6', ex: 'auto' }, { code: ru.stage.examLabel, ex: 'exam' }],
};

export default function StageScreen() {
  const params = useParams();
  const id = Number(params.id);
  const valid = Number.isInteger(id) && id >= 0 && id <= 6;
  const stage = (valid ? id : 0) as StageId;
  const navigate = useNavigate();
  const { progress } = useAppStore();
  const { dictState } = useAppSession();
  const start = useStart();
  const [tab, setTab] = useState<Tab>('ma');
  const [msg, setMsg] = useState<string | null>(null);

  useEffect(() => {
    if (!valid) navigate('/', { replace: true });
  }, [valid, navigate]);

  const info = useMemo(() => stageInfo(progress, stage), [progress, stage]);
  const st = ru.stages[stage];
  const hasTabs = stage >= 2 && stage <= 4;
  const tabs: Tab[] = stage === 4 ? [...GENDERS, 'all'] : [...GENDERS];
  const e15 = dictState.status === 'ready' ? isE15Available(dictState.data) : true;

  const run = (config: SessionConfig) => {
    setMsg(null);
    const r = start(config);
    if (r) setMsg(ru.empty[r]);
  };

  const vzorProgress = (v: Vzor) => {
    if (stage === 2) return vzorMastery(progress, 'pattern', v);
    const keys = vzorUnitKeys(v);
    return Math.min(1, keys.filter((k) => (progress.units.apply[k]?.box ?? 0) >= 3).length / 12);
  };
  const genderProgress = (gs: Gender[]) => {
    const keys = gs.flatMap((g) => VZORY_BY_GENDER[g].flatMap((v) => vzorUnitKeys(v)));
    return keys.filter((k) => (progress.units.apply[k]?.box ?? 0) >= 2).length / keys.length;
  };
  const levelOf = (scope: string) => {
    const l = progress.levels[scope]?.level;
    return l ? `L${l}` : '—';
  };

  const rows: { key: string; title: string; note: string; lang?: string; value: number; level: string; config: SessionConfig; setupQuery: string }[] =
    !hasTabs
      ? []
      : stage === 4
        ? [
            tab === 'all'
              ? {
                  key: 'all',
                  title: 'Ma + Mi + F + N',
                  note: ru.stage.allNote,
                  value: genderProgress([...GENDERS]),
                  level: levelOf('m4:all'),
                  config: { stage: 4, genders: [...GENDERS], vocab: 'core' },
                  setupQuery: '',
                }
              : {
                  key: tab,
                  title: VZORY_BY_GENDER[tab].join(', '),
                  lang: 'cs',
                  note: `${ru.gender[tab].code} · ${ru.gender[tab].ru}`,
                  value: genderProgress([tab]),
                  level: levelOf(`m4:${tab}`),
                  config: { stage: 4, genders: [tab], vocab: 'core' },
                  setupQuery: `?vzor=${encodeURIComponent(VZORY_BY_GENDER[tab][0])}`,
                },
          ]
        : VZORY_BY_GENDER[tab as Gender].map((v) => ({
            key: v,
            title: v,
            lang: 'cs',
            note: PATTERNS[v].rule,
            value: vzorProgress(v),
            level: levelOf(`m${stage}:${v}`),
            config: { stage, vzory: [v], ...(stage === 3 ? { vocab: 'core' as const } : {}) },
            setupQuery: `?vzor=${encodeURIComponent(v)}`,
          }));

  return (
    <main className="container" id="main">
      <Link to="/" className="back-link">
        {ru.stage.back}
      </Link>
      <div className="page-title">
        <h1>{ru.home.stageTitle(stage, st.title)}</h1>
        <span className="muted small">{ru.home.mastered(Math.round(info.mastery * 100))}</span>
      </div>
      <p>{st.goal}</p>
      <details className="card how">
        <summary>{ru.stage.how}</summary>
        <div className="small stack-sm how-body">
          {ru.stageHow[stage].map((p, i) => (
            <p key={i}>{p}</p>
          ))}
        </div>
      </details>

      {hasTabs ? (
        <>
          <Tabs<Tab>
            label={ru.setup.type}
            value={tab}
            onChange={setTab}
            tabs={tabs.map((t) => ({
              id: t,
              label:
                t === 'all' ? (
                  ru.stage.all
                ) : (
                  <>
                    <GenderDot gender={t} />
                    {ru.gender[t].code} <span className="muted small">{ru.gender[t].ru}</span>
                  </>
                ),
            }))}
          />
          <ul className="list card">
            {rows.map((r) => (
              <li key={r.key}>
                <span className="stage-row-main">
                  <b lang={r.lang} className="stage-row-title">
                    {r.title}
                  </b>
                  <br />
                  <span className="muted small">{r.note}</span>
                  <ProgressBar value={r.value} label={ru.home.masteredLabel(Math.round(r.value * 100))} className="stage-row-bar" />
                </span>
                <Badge title={ru.stage.levelTitle}>{r.level}</Badge>
                <ButtonLink to={`/setup/${stage}${r.setupQuery}`}>{ru.stage.setup}</ButtonLink>
                <Button variant="primary" onClick={() => run(r.config)}>
                  {ru.stage.train}
                </Button>
              </li>
            ))}
          </ul>
        </>
      ) : (
        <div className="row">
          <Button variant="primary" size="lg" onClick={() => run({ stage, ...(stage >= 5 ? { vocab: 'core' as const } : {}) })}>
            {ru.stage.train}
          </Button>
          <ButtonLink size="lg" to={`/setup/${stage}`}>
            {ru.stage.setup}
          </ButtonLink>
        </div>
      )}
      {msg && (
        <p className="small start-note err" role="status">
          {msg}
        </p>
      )}

      <h2 className="section-title">{ru.stage.exercises}</h2>
      <ul className="list card">
        {EXERCISES[stage]
          .filter((e) => e.ex !== 'E1.5' || e15)
          .map((e) => (
            <li key={e.code}>
              <Badge>{e.code}</Badge>
              <span className="grow">
                {e.ex === 'view'
                  ? ru.stage.view
                  : e.ex === 'exam'
                    ? ru.stage.examNote
                    : e.ex === 'auto'
                      ? ru.setup.kinds.E6
                      : ru.setup.kinds[e.ex]}
              </span>
              {e.ex === 'view' ? (
                <ButtonLink variant="ghost" to="/reference/pán">
                  {ru.stage.run} <Icon name="arrow" size="sm" />
                </ButtonLink>
              ) : (
                <ButtonLink variant="ghost" to={`/setup/${stage}?exercise=${encodeURIComponent(e.ex)}`}>
                  {ru.stage.run} <Icon name="arrow" size="sm" />
                </ButtonLink>
              )}
            </li>
          ))}
      </ul>
    </main>
  );
}
