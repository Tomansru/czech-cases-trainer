/** /setup/:id — session setup (SPEC §12.4, design #/setup/:id). Remembers the last settings per stage. */
import { useEffect, useMemo, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router';
import type { CaseNo, Gender, Level, Vzor } from '../../domain/types';
import type { StageId } from '../../domain/generators';
import { isE15Available } from '../../domain/generators';
import { CASES, CASE_INFO, GENDERS, VZORY_BY_GENDER } from '../../domain/cases';
import { LEVEL_NAMES } from '../../domain/hints';
import { useAppStore } from '../../app/store';
import { useAppSession } from '../../app/sessionContext';
import { ru } from '../../i18n/ru';
import { Button, Chip, Field, GenderDot, Kbd, Segmented, Switch } from '../components';
import {
  STAGE_EXERCISES, applyQuery, chosenVzory, formBlocked, hasAnswerMode, hasGrammarFilters, hasPatterns, hasTriggers,
  hasVocab, loadForm, saveForm, stageLevels, toConfig, type SetupExercise, type SetupForm,
} from '../setup/setupModel';
import { needsDict, needsTemplates, useStart } from '../setup/useStart';
import type { EmptyReason } from '../../domain/session';
import './screens.css';

function toggle<T>(arr: T[], v: T): T[] {
  return arr.includes(v) ? arr.filter((x) => x !== v) : [...arr, v];
}

export default function SetupScreen() {
  const params = useParams();
  const id = Number(params.id);
  const navigate = useNavigate();
  const valid = Number.isInteger(id) && id >= 0 && id <= 6;
  const stage = (valid ? id : 0) as StageId;
  const { settings } = useAppStore();
  const [query] = useSearchParams();
  const [form, setForm] = useState<SetupForm>(() => applyQuery(stage, loadForm(stage, settings), query));
  const [engineEmpty, setEngineEmpty] = useState<EmptyReason | null>(null);
  const { dictState, tplState } = useAppSession();
  const start = useStart();

  useEffect(() => {
    if (!valid) navigate('/', { replace: true });
  }, [valid, navigate]);

  const set = <K extends keyof SetupForm>(k: K, v: SetupForm[K]) => {
    setEngineEmpty(null);
    setForm((f) => ({ ...f, [k]: v }));
  };

  const config = useMemo(() => toConfig(stage, form), [stage, form]);
  const blocked = formBlocked(stage, form);
  const dictWait = needsDict(config) && dictState.status !== 'ready';
  const tplWait = needsTemplates(config) && tplState.status !== 'ready';
  const loadErr = (needsDict(config) && dictState.status === 'error') || (needsTemplates(config) && tplState.status === 'error');
  const e15 = dictState.status === 'ready' ? isE15Available(dictState.data) : true;
  const exercises = STAGE_EXERCISES[stage].filter((e) => e !== 'E1.5' || e15);
  const levels = stageLevels(stage);
  const disabled = blocked || dictWait || tplWait;

  const onStart = () => {
    if (disabled) return;
    saveForm(stage, form);
    const r = start(config);
    setEngineEmpty(r);
  };

  // Enter = «Начать» (not inside form controls)
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement;
      if (e.key !== 'Enter' || t.closest('button, input, select, textarea, a')) return;
      e.preventDefault();
      onStart();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  });

  const stageInfo = ru.stages[stage];
  const avail = form.genders.flatMap((g) => VZORY_BY_GENDER[g]);
  const chosen = chosenVzory(form);

  const summaryParts: string[] = [];
  if (stage === 2 || stage === 3) summaryParts.push(chosen.join(', ') || '—');
  if (stage === 4) summaryParts.push(form.genders.map((g) => ru.gender[g].code).join(' + ') || '—');
  if (hasGrammarFilters(stage)) summaryParts.push(form.cases.length === 7 ? ru.setup.allCasesShort : ru.setup.casesShort(form.cases.length));
  summaryParts.push(ru.setup.tasksShort(form.length));

  return (
    <main className="container" id="main">
      <Link to={`/stage/${stage}`} className="back-link">
        {ru.setup.back(stage)}
      </Link>
      <div className="page-title">
        <h1>{ru.setup.title}</h1>
        <span className="muted small">{ru.home.stageTitle(stage, stageInfo.title)}</span>
      </div>
      <form className="card setup-form" onSubmit={(e) => e.preventDefault()}>
        {hasPatterns(stage) && (
          <Field label={<span id="l-type">{ru.setup.type}</span>} hint={stage === 4 ? ru.setup.stage4Hint : undefined}>
            <div className="chipset" role="group" aria-labelledby="l-type">
              {GENDERS.map((g: Gender) => (
                <Chip key={g} pressed={form.genders.includes(g)} onToggle={() => set('genders', toggle(form.genders, g))}>
                  <GenderDot gender={g} />
                  <b>{ru.gender[g].code}</b>
                  <span className="muted small">{ru.gender[g].ru}</span>
                </Chip>
              ))}
            </div>
          </Field>
        )}
        {(stage === 2 || stage === 3) && (
          <Field label={<span id="l-pat">{ru.setup.patterns}</span>} hint={ru.setup.patternsHint}>
            {avail.length ? (
              <div className="chipset" role="group" aria-labelledby="l-pat">
                {avail.map((v: Vzor) => (
                  <Chip key={v} lang="cs" pressed={form.vzory.includes(v)} onToggle={() => set('vzory', toggle(form.vzory, v))}>
                    {v}
                  </Chip>
                ))}
              </div>
            ) : (
              <p className="hint">{ru.setup.pickTypeFirst}</p>
            )}
          </Field>
        )}
        <Field label={ru.setup.kind} labelFor="f-kind" hint={stage === 2 || stage === 3 ? ru.setup.mixHint23 : undefined}>
          <select id="f-kind" className="select" value={form.exercise} onChange={(e) => set('exercise', e.target.value as SetupExercise)}>
            {exercises.map((x) => (
              <option key={x} value={x}>
                {x === 'auto' && stage === 6 ? ru.setup.kinds.E6 : ru.setup.kinds[x]}
              </option>
            ))}
          </select>
        </Field>
        {hasGrammarFilters(stage) && (
          <>
            <Field label={ru.setup.number}>
              <Segmented
                label={ru.setup.number}
                value={form.number}
                onChange={(v) => set('number', v)}
                options={(['sg', 'pl', 'both'] as const).map((v) => ({ value: v, label: ru.setup.numberOpts[v] }))}
              />
            </Field>
            <Field label={<span id="l-cases">{ru.setup.cases}</span>}>
              <div className="chipset" role="group" aria-labelledby="l-cases">
                {CASES.map((c: CaseNo) => (
                  <Chip
                    key={c}
                    pressed={form.cases.includes(c)}
                    onToggle={() => set('cases', toggle(form.cases, c).sort())}
                    title={`${CASE_INFO[c].cs} · ${CASE_INFO[c].ru}`}
                  >
                    <b>{c}.</b>
                    <span className="muted small">{CASE_INFO[c].ruShort}</span>
                  </Chip>
                ))}
                <Button variant="ghost" onClick={() => set('cases', form.cases.length === 7 ? [] : [...CASES])}>
                  {form.cases.length === 7 ? ru.setup.noCases : ru.setup.allCases}
                </Button>
              </div>
            </Field>
          </>
        )}
        {hasAnswerMode(stage) && (
          <Field label={ru.setup.mode} hint={ru.setup.modeHint}>
            <Segmented
              label={ru.setup.mode}
              value={form.answerMode}
              onChange={(v) => set('answerMode', v)}
              options={(['auto', 'input', 'choice'] as const).map((v) => ({ value: v, label: ru.setup.modeOpts[v] }))}
            />
          </Field>
        )}
        {levels.length > 0 && form.exercise !== 'exam' && (
          <Field
            label={ru.setup.level}
            hint={form.level === 'auto' ? ru.setup.levelAutoHint : ru.setup.levelFixedHint(form.level, LEVEL_NAMES[form.level])}
          >
            <Segmented<'auto' | Level>
              label={ru.setup.level}
              value={form.level}
              onChange={(v) => set('level', v)}
              options={[
                { value: 'auto', label: ru.setup.levelAuto },
                ...levels.map((l) => ({ value: l, label: `L${l}`, title: LEVEL_NAMES[l] })),
              ]}
            />
          </Field>
        )}
        <Field label={ru.setup.length}>
          <Segmented
            label={ru.setup.length}
            value={form.length}
            onChange={(v) => set('length', v)}
            options={([10, 20, 30, 0] as const).map((v) => ({ value: v, label: v ? String(v) : '∞' }))}
          />
        </Field>
        {stage === 2 && (
          <div className="field">
            <Switch checked={form.usePortions} onChange={(v) => set('usePortions', v)} label={ru.setup.portions} hint={ru.setup.portionsHint} />
          </div>
        )}
        {hasVocab(stage) && !form.wordIds && (
          <>
            <Field label={ru.setup.vocab} hint={ru.setup.vocabHint}>
              <Segmented
                label={ru.setup.vocab}
                value={form.vocab}
                onChange={(v) => set('vocab', v)}
                options={(['core', 'extended', 'all'] as const).map((v) => ({ value: v, label: ru.setup.vocabOpts[v] }))}
              />
            </Field>
            <div className="field">
              <Switch
                checked={form.includeIrregular}
                onChange={(v) => set('includeIrregular', v)}
                label={ru.setup.irregular}
                hint={ru.setup.irregularHint}
              />
            </div>
          </>
        )}
        {form.wordIds && (
          <Field label={ru.setup.words}>
            <p className="hint">{ru.setup.wordsHint(form.wordIds.length)}</p>
          </Field>
        )}
        {hasTriggers(stage) && (
          <>
            <Field label={ru.setup.triggers}>
              <Segmented
                label={ru.setup.triggers}
                value={form.triggers}
                onChange={(v) => set('triggers', v)}
                options={(['all', 'prep', 'verb', 'quantity', 'contrast'] as const).map((v) => ({ value: v, label: ru.setup.triggerOpts[v] }))}
              />
            </Field>
            <Field label={ru.setup.tplLevel}>
              <Segmented
                label={ru.setup.tplLevel}
                value={form.templateLevel}
                onChange={(v) => set('templateLevel', v)}
                options={([1, 2, 3] as const).map((v) => ({ value: v, label: ru.setup.tplLevelOpts[v] }))}
              />
            </Field>
          </>
        )}
      </form>
      <div className="sticky-start">
        {blocked ? (
          <p className="small start-note err" role="status">
            {ru.setup.noTasksFilter}
          </p>
        ) : engineEmpty ? (
          <p className="small start-note err" role="status">
            {ru.empty[engineEmpty] ?? ru.setup.noTasksEngine}
          </p>
        ) : loadErr ? (
          <p className="small start-note err" role="alert">
            {ru.loadError}{' '}
            <Button variant="ghost" onClick={() => { dictState.retry(); tplState.retry(); }}>
              {ru.retry}
            </Button>
          </p>
        ) : dictWait || tplWait ? (
          <p className="small start-note muted" role="status">
            {dictWait ? ru.loadingDict : ru.loadingTemplates}
          </p>
        ) : (
          <p className="small muted start-note">{summaryParts.join(' · ')}</p>
        )}
        <Button variant="primary" size="lg" block disabled={disabled} onClick={onStart} id="start-btn">
          {ru.setup.start} <Kbd>Enter</Kbd>
        </Button>
      </div>
    </main>
  );
}
