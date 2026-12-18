/**
 * /#/debug — text-only driver for the engine: pick a stage/exercise, run tasks, see verdicts and feedback.
 * Not a production screen.
 */
import { useEffect, useMemo, useState, type FormEvent } from 'react';
import type { AnswerInput, CaseNo, CaseNumber, ExerciseId, Level, NumberKey, SentenceTask, Task, Vzor } from '../../domain/types';
import type { SessionConfig } from '../../domain/session';
import { CASES, CASE_INFO, GENDER_LABEL, VZORY, cellKey } from '../../domain/cases';
import { PATTERNS } from '../../domain/vzory';
import { triggerLabel } from '../../domain/templates';
import { LEVEL_NAMES } from '../../domain/hints';
import { useSession } from '../../app/useSession';
import { useDictionary, useTemplates } from '../../app/useData';
import { useAppStore } from '../../app/store';
import { emptyProgress } from '../../domain/progress';
import { dueCount } from '../../domain/mastery';
import { ru } from '../../i18n/ru';

const EXERCISES: Record<string, (ExerciseId | 'auto')[]> = {
  '0': ['auto', 'E0.1', 'E0.2', 'E0.3'],
  '1': ['auto', 'E1.1', 'E1.2', 'E1.3', 'E1.4', 'E1.5'],
  '2': ['auto', 'E2.2', 'E2.3', 'E2.4', 'E2.5'],
  '3': ['auto', 'E3.1', 'E3.2', 'E3.3', 'E3.4', 'E3.5'],
  '4': ['auto', 'E3.1', 'E3.2', 'E3.5', 'E4.1'],
  '5': ['auto', 'E5.1', 'E5.2', 'E5.3', 'E5.4'],
  '6': ['auto'],
  review: ['auto'],
};

function SupportBadges({ task, supports }: { task: Task; supports: NonNullable<ReturnType<typeof useSession>['supports']> }) {
  if (task.kind !== 'form' && task.kind !== 'sentence') return null;
  const b: string[] = [];
  if (supports.gender) b.push(GENDER_LABEL[task.lexeme.gender]);
  if (supports.vzor) b.push(`vzor: ${task.lexeme.vzor}`);
  if (supports.caseName) b.push(CASE_INFO[task.cell.case].label);
  if (task.kind === 'form' || task.showNumber) b.push(task.cell.number === 'sg' ? 'ед.' : 'мн.');
  return <p className="muted">{b.join(' · ')} · L{task.level} «{LEVEL_NAMES[task.level]}»</p>;
}

function PatternTable({ vzor, highlight }: { vzor: Vzor; highlight?: { case: CaseNo; number: NumberKey } }) {
  const p = PATTERNS[vzor];
  return (
    <table>
      <thead>
        <tr><th>{vzor}</th><th>ед.</th><th>мн.</th></tr>
      </thead>
      <tbody>
        {CASES.map((c) => (
          <tr key={c}>
            <th>{c}.</th>
            {(['sg', 'pl'] as const).map((n) => (
              <td key={n} className={highlight && highlight.case === c && highlight.number === n ? 'hl' : ''}>
                {p.forms[n][c - 1].join(' / ')}
              </td>
            ))}
          </tr>
        ))}
      </tbody>
    </table>
  );
}

function Sentence({ task, reveal }: { task: SentenceTask; reveal: boolean }) {
  return (
    <p className="big" lang="cs">
      {task.parts.map((p, i) => {
        const cls = [p.trigger && task.supports.trigger ? 'trigger' : '', p.kind === 'agr' ? 'agr' : ''].join(' ');
        if (p.kind === 'slot') return <b key={i}>{reveal ? p.text : '_____'}</b>;
        return <span key={i} className={cls}>{p.text}</span>;
      })}
    </p>
  );
}

function TaskView({ s }: { s: ReturnType<typeof useSession> }) {
  const task = s.task!;
  const [text, setText] = useState('');
  const [table, setTable] = useState<Record<string, string>>({});
  const [grid, setGrid] = useState<CaseNumber[]>([]);
  const [num, setNum] = useState<NumberKey>('sg');
  const answered = s.phase === 'feedback';
  const submit = (input: AnswerInput) => (answered ? s.next() : s.answer(input));
  const onSubmitText = (e: FormEvent) => {
    e.preventDefault();
    submit({ kind: 'text', value: text });
  };
  const step = task.kind === 'sentence' ? task.steps[s.state!.stepIndex] : null;
  const supports = s.supports;

  return (
    <div className="task">
      <p className="muted">
        #{task.seq + 1} · {task.exercise} · {task.kind} · {task.origin}
        {s.state && ` · ${s.state.mainAnswered}/${s.state.length || '∞'} · серия ${s.state.streak}`}
      </p>
      {s.banner && (
        <p className="dia">
          {s.banner.direction === 'up' ? 'Убираем подсказку' : 'Вернём подсказку'}: L{s.banner.from} → L{s.banner.to}
        </p>
      )}

      {task.kind === 'classify' && (
        <>
          <p>{task.prompt}</p>
          {task.subject && (
            <p className="big" lang={task.subject.lang}>
              {task.subject.highlight ? (
                <>
                  {task.subject.text.slice(0, task.subject.highlight[0])}
                  <b className="trigger">{task.subject.text.slice(task.subject.highlight[0], task.subject.highlight[1])}</b>
                  {task.subject.text.slice(task.subject.highlight[1])}
                </>
              ) : (
                task.subject.text
              )}
            </p>
          )}
          {task.badges && <p className="muted">{task.badges.join(' · ')}</p>}
          <div className="opts">
            {task.options.map((o, i) => (
              <button key={o.id} disabled={answered} onClick={() => s.answer({ kind: 'option', value: o.id })}>
                {i + 1}. {o.label} {o.hint && <small className="muted">{o.hint}</small>}
              </button>
            ))}
          </div>
        </>
      )}

      {task.kind === 'form' && (
        <>
          <p className="big" lang="cs">
            {task.lexeme.lemma} {task.lexeme.ru && <span className="muted">({task.lexeme.ru})</span>} · {task.cell.case}. pád ·{' '}
            {task.cell.number === 'sg' ? 'ед.' : 'мн.'}
          </p>
          {supports && <SupportBadges task={task} supports={supports} />}
          {supports?.table && <PatternTable vzor={task.lexeme.vzor} highlight={supports.cell ? task.cell : undefined} />}
        </>
      )}

      {task.kind === 'sentence' && (
        <>
          <Sentence task={task} reveal={answered} />
          <p className="muted" lang="ru">{task.ru}</p>
          <p lang="cs">
            <b>{task.lexeme.lemma}</b> · {task.lexeme.ru}
          </p>
          {supports && <SupportBadges task={task} supports={supports} />}
          {supports?.trigger && <p className="muted">{triggerLabel(task.triggerKey)} + ?</p>}
          {s.stepFeedback && (
            <p className={s.stepFeedback.correct ? 'ok' : 'bad'}>
              Шаг «{s.stepFeedback.step}»: {s.stepFeedback.correct ? 'верно' : `неверно → ${s.stepFeedback.expected}`}. {s.stepFeedback.explain}
            </p>
          )}
          {step === 'vzor' && !answered && (
            <>
              <p>По какому образцу склоняется <b>{task.lexeme.lemma}</b>?</p>
              <div className="opts">
                {task.vzorOptions!.map((v) => (
                  <button key={v} onClick={() => s.answer({ kind: 'vzor', value: v })}>{v}</button>
                ))}
              </div>
            </>
          )}
          {step === 'case' && !answered && (
            <>
              <p>Какой падеж нужен в пропуске?</p>
              {task.askNumber && (
                <p>
                  <label><input type="radio" checked={num === 'sg'} onChange={() => setNum('sg')} /> ед.</label>
                  <label><input type="radio" checked={num === 'pl'} onChange={() => setNum('pl')} /> мн.</label>
                </p>
              )}
              <div className="opts">
                {CASES.map((c) => (
                  <button key={c} onClick={() => s.answer({ kind: 'case', value: c, number: task.askNumber ? num : undefined })}>
                    {c}. pád
                  </button>
                ))}
              </div>
            </>
          )}
        </>
      )}

      {(task.kind === 'form' || (task.kind === 'sentence' && step === 'form')) &&
        (task.mode === 'choice' && task.options ? (
          <div className="opts">
            {task.options.map((o, i) => (
              <button key={o} disabled={answered} lang="cs" onClick={() => s.answer({ kind: 'option', value: o })}>
                {i + 1}. {o}
              </button>
            ))}
          </div>
        ) : (
          <form onSubmit={onSubmitText}>
            <input
              type="text" lang="cs" autoFocus value={text} onChange={(e) => setText(e.target.value)}
              autoCapitalize="none" autoCorrect="off" spellCheck={false} autoComplete="off" readOnly={answered}
            />{' '}
            <button type="submit">{answered ? ru.next : ru.check}</button>
          </form>
        ))}

      {task.kind === 'table' && (
        <>
          <p className="big" lang="cs">{task.lexeme.lemma} — заполните таблицу</p>
          <table>
            <tbody>
              {task.cells.map(({ cell }) => {
                const k = cellKey(cell.case, cell.number);
                return (
                  <tr key={k}>
                    <th>{cell.case}. {cell.number}</th>
                    <td>
                      <input type="text" lang="cs" value={table[k] ?? ''} readOnly={answered}
                        onChange={(e) => setTable({ ...table, [k]: e.target.value })} />
                    </td>
                    {answered && (
                      <td className={s.feedback?.table?.cells.find((c) => c.key === k)?.status === 'wrong' ? 'bad' : 'ok'}>
                        {s.feedback?.table?.cells.find((c) => c.key === k)?.expected.join(' / ')}
                      </td>
                    )}
                  </tr>
                );
              })}
            </tbody>
          </table>
          {!answered && <button onClick={() => s.answer({ kind: 'table', values: table })}>{ru.check}</button>}
        </>
      )}

      {task.kind === 'reverse' && (
        <>
          <p className="big" lang="cs">{task.form} <span className="muted">({task.lexeme.lemma})</span> — отметьте все падежи</p>
          <table>
            <thead><tr><th /> {task.numbers.map((n) => <th key={n}>{n}</th>)}</tr></thead>
            <tbody>
              {CASES.map((c) => (
                <tr key={c}>
                  <th>{c}.</th>
                  {task.numbers.map((n) => {
                    const on = grid.some((g) => g.case === c && g.number === n);
                    return (
                      <td key={n}>
                        <input type="checkbox" checked={on} disabled={answered}
                          onChange={() => setGrid(on ? grid.filter((g) => !(g.case === c && g.number === n)) : [...grid, { case: c, number: n }])} />
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          {!answered && <button onClick={() => s.answer({ kind: 'grid', cells: grid })}>{ru.check}</button>}
        </>
      )}

      <p className="opts">
        {!answered && 'supports' in task && <button onClick={s.hint}>{ru.hint} (H)</button>}
        {answered && <button onClick={s.next} autoFocus={task.kind !== 'form' && task.kind !== 'sentence'}>{ru.next}</button>}
        <button onClick={() => s.finish()}>{ru.finish}</button>
      </p>

      {answered && s.feedback && (
        <div aria-live="polite">
          <p className={s.feedback.status === 'correct' ? 'ok' : s.feedback.status === 'diacritics' ? 'dia' : 'bad'}>
            <b>{ru.verdict[s.feedback.status]}</b>
            {s.feedback.gaveUp && ' (сдался)'}
            {s.feedback.hinted && ' · с подсказкой'}
          </p>
          {s.feedback.form && (
            <>
              <p lang="cs">
                Верно: {s.feedback.form.expectedSplit.stem}<b>{s.feedback.form.expectedSplit.ending || '∅'}</b>
                {s.feedback.form.expected.length > 1 && ` (также: ${s.feedback.form.expected.slice(1).join(', ')})`}
              </p>
              {s.feedback.form.variantNote && <p>{s.feedback.form.variantNote}</p>}
              {s.feedback.form.inputCells && (
                <p>Вы ввели форму: {s.feedback.form.inputCells.map((c) => `${c.case}. pád ${c.number === 'sg' ? 'ед.' : 'мн.'}`).join(', ')}</p>
              )}
              {s.feedback.form.russism && <p className="bad">{s.feedback.form.russism}</p>}
              {s.feedback.form.pattern && (
                <p lang="cs">как <b>{s.feedback.form.pattern.vzor}</b> → {s.feedback.form.pattern.split.stem}<b>{s.feedback.form.pattern.split.ending}</b></p>
              )}
              {s.feedback.form.rules.map((r) => (
                <p key={r.id}><b>{r.title}.</b> {r.text} <i>{r.examples.join(', ')}</i></p>
              ))}
              {s.feedback.form.cheat && <p className="muted">Шпаргалка: {s.feedback.form.cheat.title} — {s.feedback.form.cheat.text}</p>}
            </>
          )}
          {s.feedback.classify && <p>{s.feedback.classify.explain}</p>}
          {s.feedback.reverse && (
            <p>Пропущено: {s.feedback.reverse.missing.map((c) => cellKey(c.case, c.number)).join(', ') || '—'}; лишнее: {s.feedback.reverse.extra.map((c) => cellKey(c.case, c.number)).join(', ') || '—'}</p>
          )}
          {s.feedback.sentence && (
            <>
              <p lang="cs"><b>{s.feedback.sentence.full}</b></p>
              <p>{s.feedback.sentence.chain.map((c) => `${c.label} ${c.value}${c.correct === null ? '' : c.correct ? ' ✓' : ' ✗'}`).join(' · ')}</p>
              <p>{s.feedback.sentence.why}</p>
              {s.feedback.sentence.wrongCaseNote && <p className="bad">{s.feedback.sentence.wrongCaseNote}</p>}
              {s.feedback.sentence.ruTrap && <p className="dia">Не как в русском: {s.feedback.sentence.ruTrap}</p>}
              {s.feedback.sentence.contrastExample && <p className="muted" lang="cs">Сравните: {s.feedback.sentence.contrastExample}</p>}
            </>
          )}
        </div>
      )}
    </div>
  );
}

export default function DebugScreen() {
  const dictState = useDictionary();
  const tplState = useTemplates();
  const { progress, setProgress, today } = useAppStore();
  const dict = dictState.status === 'ready' ? dictState.data : null;
  const templates = tplState.status === 'ready' ? tplState.data : null;
  const s = useSession({ dict, templates });

  const [stage, setStage] = useState<string>('2');
  const [exercise, setExercise] = useState<ExerciseId | 'auto'>('auto');
  const [number, setNumber] = useState<'sg' | 'pl' | 'both'>('both');
  const [level, setLevel] = useState<'auto' | Level>('auto');
  const [length, setLength] = useState(10);
  const [vzor, setVzor] = useState<'' | Vzor>('');
  const [answerMode, setAnswerMode] = useState<'auto' | 'input' | 'choice'>('auto');
  const [portions, setPortions] = useState(true);
  const [exam, setExam] = useState(false);

  const config: SessionConfig = useMemo(
    () => ({
      stage: stage === 'review' ? 'review' : (Number(stage) as SessionConfig['stage']),
      exercise,
      number,
      level,
      length,
      answerMode,
      usePortions: portions,
      exam,
      ...(vzor ? { vzory: [vzor] } : {}),
    }),
    [stage, exercise, number, level, length, vzor, answerMode, portions, exam],
  );

  // keyboard: H = hint, Enter after feedback = next
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const inField = (e.target as HTMLElement)?.tagName === 'INPUT';
      if ((e.key === 'h' || e.key === 'H') && (!inField || e.altKey || e.ctrlKey) && s.phase === 'question') {
        e.preventDefault();
        s.hint();
      }
      if (e.key === 'Enter' && s.phase === 'feedback' && !inField) s.next();
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [s]);

  return (
    <section className="debug">
      <h1>{ru.screens.debug}</h1>
      <p className="muted">
        Словарь: {dictState.status === 'ready' ? `${dictState.data.nouns.length} слов (${dictState.data.source})` : dictState.status}
        {' · '}
        Шаблоны: {tplState.status === 'ready' ? `${tplState.data.templates.length} (${tplState.data.source})` : tplState.status}
        {' · '}К повторению: {dueCount(progress, today)}
        {(dictState.status === 'error' || tplState.status === 'error') && (
          <button onClick={() => { dictState.retry(); tplState.retry(); }}>{ru.retry}</button>
        )}
      </p>

      <fieldset>
        <legend>Сессия</legend>
        <label>Этап
          <select value={stage} onChange={(e) => { setStage(e.target.value); setExercise('auto'); }}>
            {['0', '1', '2', '3', '4', '5', '6', 'review'].map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
        <label>Упражнение
          <select value={exercise} onChange={(e) => setExercise(e.target.value as ExerciseId | 'auto')}>
            {EXERCISES[stage].map((x) => <option key={x} value={x}>{x}</option>)}
          </select>
        </label>
        <label>Образец
          <select value={vzor} onChange={(e) => setVzor(e.target.value as Vzor | '')}>
            <option value="">все</option>
            {VZORY.map((v) => <option key={v} value={v}>{v}</option>)}
          </select>
        </label>
        <label>Число
          <select value={number} onChange={(e) => setNumber(e.target.value as 'sg' | 'pl' | 'both')}>
            <option value="both">оба</option><option value="sg">ед.</option><option value="pl">мн.</option>
          </select>
        </label>
        <label>Уровень
          <select value={String(level)} onChange={(e) => setLevel(e.target.value === 'auto' ? 'auto' : (Number(e.target.value) as Level))}>
            <option value="auto">авто</option>
            {[1, 2, 3, 4, 5, 6].map((l) => <option key={l} value={l}>L{l}</option>)}
          </select>
        </label>
        <label>Ответ
          <select value={answerMode} onChange={(e) => setAnswerMode(e.target.value as 'auto' | 'input' | 'choice')}>
            <option value="auto">авто</option><option value="input">ввод</option><option value="choice">выбор</option>
          </select>
        </label>
        <label>Длина <input type="number" min={0} max={100} value={length} onChange={(e) => setLength(Number(e.target.value))} style={{ width: '4rem' }} /></label>
        <label><input type="checkbox" checked={portions} onChange={(e) => setPortions(e.target.checked)} /> порции (этап 2)</label>
        <label><input type="checkbox" checked={exam} onChange={(e) => setExam(e.target.checked)} /> экзамен (этап 6)</label>
        <p>
          <button onClick={() => s.start(config)}>{ru.start}</button>{' '}
          <button onClick={() => { if (confirm('Сбросить весь прогресс?')) setProgress(emptyProgress(new Date().toISOString())); }}>Сбросить прогресс</button>
        </p>
      </fieldset>

      {s.state?.emptyReason && <p className="bad">{ru.empty[s.state.emptyReason]}</p>}
      {s.task && s.phase !== 'done' && <TaskView key={`${s.task.seq}-${s.state?.stepIndex ?? 0}`} s={s} />}

      {s.summary && !s.state?.emptyReason && (
        <div className="task">
          <h2>{ru.screens.summary}</h2>
          <p>
            Верно {s.summary.correct} из {s.summary.answered} ({Math.round(s.summary.accuracy * 100)} %), время {Math.round(s.summary.durationMs / 1000)} с,
            лучшая серия {s.summary.bestStreak}
          </p>
          <p>Продвинулись ячейки: {s.summary.advanced} · вернулись назад: {s.summary.regressed} · освоено новых: {s.summary.newlyMastered}</p>
          {s.summary.levelChanges.map((c, i) => <p key={i}>{c.scope}: L{c.from} → L{c.to}</p>)}
          {s.summary.mistakes.length > 0 && (
            <table>
              <thead><tr><th>Задание</th><th>Ваш ответ</th><th>Верно</th></tr></thead>
              <tbody>
                {s.summary.mistakes.map((m) => (
                  <tr key={m.seq}><td lang="cs">{m.prompt}</td><td>{m.yourAnswer}</td><td lang="cs">{m.expected}</td></tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      <details>
        <summary>state (JSON)</summary>
        <pre>{JSON.stringify(s.state ? { ...s.state, progress: '…', history: s.state.history.length } : null, null, 1)}</pre>
      </details>
    </section>
  );
}
