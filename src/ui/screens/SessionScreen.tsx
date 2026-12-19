/**
 * /session — the exercise screen (SPEC §12.4, design «Сессия»): every task kind of the engine,
 * feedback states, supports panel by level, hint, manual level, exit with confirmation.
 * Keys: Enter — check / next, 1–4 (1–7) — options, H / Alt+H — hint, R — reference, Esc — exit.
 */
import { useCallback, useEffect, useLayoutEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { AnswerInput, CaseNo, NumberKey, SentenceTask, StepKind, Task, Vzor } from '../../domain/types';
import type { LevelChoice, SessionState } from '../../domain/session';
import { changedSupportName, LEVEL_NAMES } from '../../domain/hints';
import { CASES, VZORY_BY_GENDER, cellKey, parseCellKey } from '../../domain/cases';
import { toggleStar } from '../../domain/progress';
import { useAppStore } from '../../app/store';
import { loadSavedSession, useAppSession } from '../../app/sessionContext';
import { ru } from '../../i18n/ru';
import { Button, ButtonLink, Icon, Modal, Plaque, Segmented, Sheet, VzorTable } from '../components';
import { SessionHeader } from '../session/SessionHeader';
import { TaskCard } from '../session/TaskCard';
import { AnswerField, CasePicks, CheckRow, HintButton, KeysNote, OptionList, ReverseGrid, TableInputs, VzorPicks } from '../session/Answer';
import { FeedbackPanel, StepResultBox, feedbackKind } from '../session/FeedbackPanel';
import '../session/session.css';

const CONSONANT_LETTERS: Record<string, string> = ru.consonants;

/** Number in the on-screen step list of stage 6 (the given case step counts). */
function stepNo(task: SentenceTask, step: StepKind): number {
  const order: StepKind[] = [...(task.steps.includes('vzor') ? (['vzor'] as StepKind[]) : []), 'case', ...(task.steps.includes('form') ? (['form'] as StepKind[]) : [])];
  return order.indexOf(step) + 1;
}

function isTyping(t: EventTarget | null): boolean {
  const el = t as HTMLElement | null;
  if (!el) return false;
  return el.tagName === 'INPUT' || el.tagName === 'TEXTAREA' || el.isContentEditable;
}

interface ViewProps {
  s: SessionState;
  plaque: string | null;
  showKeys: boolean;
  dialogOpen: boolean;
  menuOpen: boolean;
  closeMenu: () => void;
  onExit: () => void;
  onRef: () => void;
  answer: (i: AnswerInput) => void;
  hint: () => void;
  next: () => void;
  starred: boolean;
  onStar: () => void;
}

/** One task (remounted per task: local input state resets). */
function TaskView({ s, plaque, showKeys, dialogOpen, menuOpen, closeMenu, onExit, onRef, answer, hint, next, starred, onStar }: ViewProps) {
  const task = s.task as Task;
  const phase = s.phase;
  const fb = s.feedback;
  const [text, setText] = useState('');
  const [table, setTable] = useState<Record<string, string>>({});
  const [grid, setGrid] = useState<Set<string>>(new Set());
  const [num, setNum] = useState<NumberKey | null>(null);
  const [ack, setAck] = useState(0);
  const nextRef = useRef<HTMLButtonElement>(null);
  const fbRef = useRef<HTMLDivElement>(null);

  const answered = phase === 'feedback';
  const pending = task.kind === 'sentence' && phase === 'question' && s.stepResults.length > ack ? s.stepResults[ack] : null;
  const step: StepKind | null = task.kind === 'sentence' ? (pending ? pending.step : task.steps[Math.min(s.stepIndex, task.steps.length - 1)]) : null;
  const supports = s.supports;
  const exam = task.kind === 'sentence' && !!task.exam;
  const canHint = phase === 'question' && !pending && !!supports && !exam && (task.kind === 'form' || task.kind === 'sentence');

  // a new task starts at the top of the page (the answer field then takes focus)
  useLayoutEffect(() => {
    window.scrollTo(0, 0);
  }, []);

  // focus «Далее» / step continue; bring the feedback into view
  useEffect(() => {
    if (answered || pending) {
      nextRef.current?.focus({ preventScroll: true });
      // keep the verdict visible: lift the feedback block if its top is in the lower part of the screen
      const el = fbRef.current;
      if (el) {
        const top = el.getBoundingClientRect().top;
        if (top > window.innerHeight * 0.6) window.scrollBy({ top: top - window.innerHeight * 0.3, behavior: 'smooth' });
      }
    }
  }, [answered, pending]);

  const checkText = () => {
    if (!text.trim()) return;
    answer({ kind: 'text', value: text });
  };
  const checkTable = () => answer({ kind: 'table', values: table });
  const checkGrid = () => {
    if (!grid.size) return;
    answer({ kind: 'grid', cells: [...grid].map(parseCellKey) });
  };
  const pickCase = (c: CaseNo) => {
    if (task.kind !== 'sentence') return;
    if (task.askNumber && !num) return;
    answer({ kind: 'case', value: c, ...(task.askNumber && num ? { number: num } : {}) });
  };
  const continueStep = () => setAck((a) => a + 1);

  // option shortcuts for the current view
  let choices: (() => void)[] = [];
  if (phase === 'question' && !pending) {
    if (task.kind === 'classify') choices = task.options.map((o) => () => answer({ kind: 'option', value: o.id }));
    else if (task.kind === 'form' && task.mode === 'choice') choices = (task.options ?? []).map((o) => () => answer({ kind: 'option', value: o }));
    else if (task.kind === 'sentence') {
      if (step === 'case') choices = CASES.map((c) => () => pickCase(c));
      else if (step === 'vzor') {
        const opts = task.vzorOptions ?? VZORY_BY_GENDER[task.lexeme.gender];
        if (opts.length <= 9) choices = opts.map((v) => () => answer({ kind: 'vzor', value: v }));
      } else if (step === 'form' && task.mode === 'choice') choices = (task.options ?? []).map((o) => () => answer({ kind: 'option', value: o }));
    }
  }

  const keyRef = useRef<(e: KeyboardEvent) => void>(() => {});
  const onKey = (e: KeyboardEvent) => {
    if (dialogOpen || e.defaultPrevented) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (menuOpen) closeMenu();
      else onExit();
      return;
    }
    if ((e.altKey || e.ctrlKey) && e.code === 'KeyH') {
      e.preventDefault();
      if (canHint) hint();
      return;
    }
    if (e.metaKey || e.ctrlKey || e.altKey || isTyping(e.target)) return;
    const tag = (e.target as HTMLElement | null)?.tagName;
    if (e.key === 'Enter') {
      if (tag === 'BUTTON' || tag === 'A' || tag === 'SUMMARY') return; // native activation
      e.preventDefault();
      if (answered) next();
      else if (pending) continueStep();
      else if (task.kind === 'reverse') checkGrid();
      else if (task.kind === 'table') checkTable();
      return;
    }
    const m = /^(?:Digit|Numpad)([1-9])$/.exec(e.code);
    if (m) {
      const f = choices[Number(m[1]) - 1];
      if (f) {
        e.preventDefault();
        f();
      }
      return;
    }
    if (e.code === 'KeyH' && canHint) {
      e.preventDefault();
      hint();
    } else if (e.code === 'KeyR' && 'lexeme' in task && task.lexeme) {
      e.preventDefault();
      onRef();
    }
  };
  useEffect(() => {
    keyRef.current = onKey;
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => keyRef.current(e);
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  const hintBtn = canHint && supports && 'level' in task ? <HintButton supports={supports} level={task.level} onHint={hint} /> : null;

  // ------------------------------------------------------------ answer area
  let answerArea: React.ReactNode = null;
  const formStatus = (): '' | 'ok' | 'warn' | 'err' => {
    if (!fb) return '';
    if (fb.form && !fb.gaveUp) return fb.form.status === 'correct' ? 'ok' : fb.form.verdict.kind === 'diacritics' ? 'warn' : 'err';
    return feedbackKind(fb);
  };

  if (task.kind === 'classify') {
    const isCases = task.options.length === 7 && task.options.every((o) => /^[1-7]$/.test(o.id));
    const chosen = fb?.classify?.chosen;
    if (isCases) {
      const marks: Partial<Record<CaseNo, 'ok' | 'err'>> = {};
      if (answered) {
        for (const c of task.correct) marks[Number(c) as CaseNo] = 'ok';
        if (chosen && !task.correct.includes(chosen)) marks[Number(chosen) as CaseNo] = 'err';
      }
      answerArea = (
        <section className="answer">
          <CasePicks answered={answered} marks={marks} onPick={(c) => answer({ kind: 'option', value: String(c) })} />
          {!answered && <KeysNote from={1} to={7} />}
        </section>
      );
    } else {
      const marks: Record<string, 'ok' | 'err' | 'dim'> = {};
      if (answered) {
        for (const o of task.options) marks[o.id] = task.correct.includes(o.id) ? 'ok' : o.id === chosen ? 'err' : 'dim';
      }
      const cs = task.exercise === 'E1.3' || task.exercise === 'E1.4' || task.exercise === 'E1.5';
      answerArea = (
        <section className="answer">
          <OptionList
            label={ru.session.options}
            options={task.options.map((o) => ({
              id: o.id,
              label: o.label,
              sub: o.hint ?? (CONSONANT_LETTERS[o.id] ? <span lang="cs">{CONSONANT_LETTERS[o.id]}</span> : undefined),
            }))}
            answered={answered}
            marks={marks}
            small={!cs}
            lang={cs ? 'cs' : undefined}
            onPick={(id) => answer({ kind: 'option', value: id })}
          />
          {!answered && <KeysNote from={1} to={task.options.length} />}
        </section>
      );
    }
  } else if (task.kind === 'form') {
    if (task.mode === 'choice') {
      const marks: Record<string, 'ok' | 'err' | 'dim'> = {};
      if (answered && fb?.form) for (const o of task.options ?? []) marks[o] = task.answers.includes(o) ? 'ok' : o === fb.form.input ? 'err' : 'dim';
      answerArea = (
        <section className="answer">
          <OptionList
            label={ru.session.options}
            two
            lang="cs"
            options={(task.options ?? []).map((o) => ({ id: o, label: o }))}
            answered={answered}
            marks={marks}
            onPick={(id) => answer({ kind: 'option', value: id })}
          />
          {!answered && (
            <div className="actions">
              {hintBtn}
              <KeysNote from={1} to={(task.options ?? []).length} />
            </div>
          )}
        </section>
      );
    } else {
      answerArea = (
        <section className="answer">
          <AnswerField value={answered && fb?.form ? fb.form.input || text : text} onChange={setText} onSubmit={checkText} status={formStatus()} readOnly={answered} showKeys={showKeys} />
          {!answered && <CheckRow disabled={!text.trim()} onCheck={checkText} hint={hintBtn} />}
        </section>
      );
    }
  } else if (task.kind === 'table') {
    answerArea = (
      <>
        <TableInputs
          cells={task.cells.map((c) => cellKey(c.cell.case, c.cell.number))}
          values={table}
          onChange={(k, v) => setTable((t) => ({ ...t, [k]: v }))}
          result={fb?.table ?? null}
          showKeys={showKeys}
          onDone={() => document.getElementById('check-btn')?.focus()}
        />
        {!answered && (
          <div className="actions">
            <Button variant="primary" size="lg" id="check-btn" onClick={checkTable}>
              {ru.session.checkAll}
            </Button>
          </div>
        )}
      </>
    );
  } else if (task.kind === 'reverse') {
    answerArea = (
      <>
        <ReverseGrid
          numbers={task.numbers}
          selected={grid}
          onToggle={(k) =>
            setGrid((g) => {
              const n = new Set(g);
              if (n.has(k)) n.delete(k);
              else n.add(k);
              return n;
            })
          }
          result={fb?.reverse ?? null}
          onCheck={checkGrid}
        />
        {!answered && <CheckRow disabled={!grid.size} onCheck={checkGrid} />}
      </>
    );
  } else if (task.kind === 'sentence') {
    const multi = s.config.stage === 6 && !task.exam;
    const stepRes = pending ?? (answered ? fb?.steps?.find((r) => r.step === step) ?? null : null);
    const stepAnswered = !!pending || answered;
    const nextLabel = (() => {
      const nx = task.steps[ack + 1];
      if (nx === 'case') return ru.session.toStep2;
      return task.steps.includes('case') ? ru.session.toStep3 : ru.session.toForm;
    })();
    if (step === 'vzor') {
      answerArea = (
        <section className="answer card stack">
          <p className="step-q">
            {ru.session.stepN(stepNo(task, 'vzor'))} {ru.session.stepVzorQ} <b lang="cs">{task.lexeme.lemma}</b>?
          </p>
          <VzorPicks
            options={task.vzorOptions ?? VZORY_BY_GENDER[task.lexeme.gender]}
            answered={stepAnswered}
            chosen={stepRes?.chosen}
            correct={task.lexeme.vzor}
            onPick={(v: Vzor) => answer({ kind: 'vzor', value: v })}
          />
          {stepRes && pending ? (
            <StepResultBox r={stepRes} next={nextLabel} nextRef={nextRef} onNext={continueStep} />
          ) : (
            !stepAnswered && (task.vzorOptions ?? VZORY_BY_GENDER[task.lexeme.gender]).length <= 9 && (
              <KeysNote from={1} to={(task.vzorOptions ?? VZORY_BY_GENDER[task.lexeme.gender]).length} />
            )
          )}
        </section>
      );
    } else if (step === 'case') {
      const marks: Partial<Record<CaseNo, 'ok' | 'err'>> = {};
      if (stepRes) {
        marks[task.cell.case] = 'ok';
        const ch = Number(stepRes.chosen.split(/\D/)[0]);
        if (ch && ch !== task.cell.case) marks[ch as CaseNo] = 'err';
      }
      answerArea = (
        <section className="answer card stack">
          <p className="step-q">
            {multi ? `${ru.session.stepN(stepNo(task, 'case'))} ${ru.session.stepCaseQ}` : ru.session.caseOnlyQ}
          </p>
          {task.askNumber && (
            <div className="num-seg">
              <span>{ru.session.numberQ}</span>
              <Segmented<NumberKey>
                label={ru.setup.number}
                value={(stepRes ? task.cell.number : num) ?? ('' as NumberKey)}
                options={[
                  { value: 'sg', label: ru.numberFull.sg, disabled: stepAnswered },
                  { value: 'pl', label: ru.numberFull.pl, disabled: stepAnswered },
                ]}
                onChange={setNum}
              />
            </div>
          )}
          <CasePicks answered={stepAnswered} marks={marks} onPick={pickCase} disabled={task.askNumber && !num} />
          {stepRes && pending ? (
            <StepResultBox r={stepRes} next={nextLabel} nextRef={nextRef} onNext={continueStep} />
          ) : (
            !stepAnswered && (task.askNumber && !num ? <p className="dia-note">{ru.session.numberFirst}</p> : <KeysNote from={1} to={7} />)
          )}
        </section>
      );
    } else {
      // form step
      const q = multi ? (
        <p className="step-q">
          {ru.session.stepN(stepNo(task, 'form'))} {ru.session.stepFormQ} <b lang="cs">{task.lexeme.lemma}</b>
        </p>
      ) : null;
      if (task.mode === 'choice') {
        const marks: Record<string, 'ok' | 'err' | 'dim'> = {};
        if (answered && fb?.form) for (const o of task.options ?? []) marks[o] = task.answers.includes(o) ? 'ok' : o === fb.form.input ? 'err' : 'dim';
        answerArea = (
          <section className="answer">
            {q}
            <OptionList
              label={ru.session.options}
              two
              lang="cs"
              options={(task.options ?? []).map((o) => ({ id: o, label: o }))}
              answered={answered}
              marks={marks}
              onPick={(id) => answer({ kind: 'option', value: id })}
            />
            {!answered && (
              <div className="actions">
                {hintBtn}
                <KeysNote from={1} to={(task.options ?? []).length} />
              </div>
            )}
          </section>
        );
      } else {
        answerArea = (
          <section className="answer">
            {q}
            <AnswerField value={answered && fb?.form ? fb.form.input || text : text} onChange={setText} onSubmit={checkText} status={formStatus()} readOnly={answered} showKeys={showKeys} />
            {!answered && <CheckRow disabled={!text.trim()} onCheck={checkText} hint={hintBtn} />}
          </section>
        );
      }
    }
  }

  const fillSlot = answered && ((task.kind === 'sentence' && task.steps.includes('form')) || (task.kind === 'classify' && !!task.pair));
  const filled = fillSlot ? { bad: !!fb && feedbackKind(fb) === 'err' } : null;
  const tableSupport = (task.kind === 'form' || task.kind === 'sentence') && supports?.table ? task : null;
  const tableNode = tableSupport ? (
    <VzorTable vzor={tableSupport.lexeme.vzor} highlight={supports?.cell ? tableSupport.cell : null} compact />
  ) : null;

  return (
    <div className={`s-wrap${tableNode ? ' has-aside' : ''}`}>
      <div className="s-grid">
        <main className="s-main" id="main">
          {plaque && <Plaque>{plaque}</Plaque>}
          {s.banner && answered && (
            <Plaque>
              {s.banner.direction === 'up'
                ? ru.session.bannerUp(changedSupportName(s.banner.from, s.banner.to))
                : ru.session.bannerDown(changedSupportName(s.banner.from, s.banner.to))}
            </Plaque>
          )}
          <TaskCard s={s} filled={filled} />
          {tableNode && tableSupport && (
            <details className="o2-mobile" open>
              <summary>
                {ru.session.tableMobile(tableSupport.lexeme.vzor)}
                <span className="spacer" />
                <Icon name="down" size="sm" />
              </summary>
              <div>{tableNode}</div>
            </details>
          )}
          {answerArea}
          <div aria-live="polite" ref={fbRef}>
            {answered && fb && (
              <FeedbackPanel ref={nextRef} feedback={fb} task={task} actions={{ onNext: next, onReference: onRef, onStar, starred }} />
            )}
          </div>
        </main>
        <aside className="s-aside" aria-label={ru.session.supportAside}>
          {tableNode && tableSupport && (
            <div className="card">
              <h2 className="small muted aside-title">{supports?.cell ? ru.session.tableTitleHl : ru.session.tableTitle}</h2>
              {tableNode}
            </div>
          )}
        </aside>
      </div>
    </div>
  );
}

export default function SessionScreen() {
  const session = useAppSession();
  const { settings, progress } = useAppStore();
  const navigate = useNavigate();
  const s = session.state;
  const [exitOpen, setExitOpen] = useState(false);
  const [refOpen, setRefOpen] = useState(false);
  const [menuOpen, setMenuOpen] = useState(false);
  const [plaque, setPlaque] = useState<{ seq: number; text: string } | null>(null);
  const triedRestore = useRef(false);

  // reload on /session: resume the saved session
  useEffect(() => {
    if (s || triedRestore.current) return;
    triedRestore.current = true;
    const saved = loadSavedSession();
    if (saved) session.restore({ ...saved, progress } as SessionState);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const done = s?.phase === 'done' && !s.emptyReason;
  useEffect(() => {
    if (done) navigate('/summary', { replace: true });
  }, [done, navigate]);

  const onLevel = useCallback(
    (c: LevelChoice) => {
      if (!s?.task || (s.task.kind !== 'form' && s.task.kind !== 'sentence')) return;
      const t = s.task;
      const from = t.kind === 'sentence' && t.exam ? 6 : t.level;
      let text: string;
      if (c === 'exam') text = ru.session.plaqueExam;
      else if (c === 'auto') text = ru.session.plaqueAuto;
      else if (c > from) text = ru.session.plaqueUp(c, LEVEL_NAMES[c], changedSupportName(from, c));
      else if (c < from) text = ru.session.plaqueDown(c, changedSupportName(from, c));
      else text = ru.session.plaqueManual(c, LEVEL_NAMES[c]);
      session.setSessionLevel(c);
      setPlaque({ seq: t.seq, text });
      setMenuOpen(false);
      window.requestAnimationFrame(() => document.getElementById('answer')?.focus());
    },
    [s, session],
  );

  if (!s) {
    return (
      <div className="session-empty stack">
        <h1>{ru.session.noSession}</h1>
        <ButtonLink to="/" variant="primary">
          {ru.toHome}
        </ButtonLink>
      </div>
    );
  }
  if (s.phase === 'done') {
    if (!s.emptyReason) return null;
    return (
      <div className="session-empty stack">
        <h1>{ru.session.emptyTitle}</h1>
        <p>{ru.empty[s.emptyReason]}</p>
        <div className="row">
          <ButtonLink to="/" variant="primary">
            {ru.toHome}
          </ButtonLink>
          {typeof s.config.stage === 'number' && <Link to={`/setup/${s.config.stage}`}>{ru.stage.setup}</Link>}
        </div>
      </div>
    );
  }
  const task = s.task!;
  const lex = 'lexeme' in task ? task.lexeme : undefined;
  const starred = !!lex && s.progress.starred.includes(lex.id);
  // «Авто» — on touch screens (phones, tablets); with a physical keyboard the keys are hidden
  const showKeys =
    settings.showKeyboard === 'always' ||
    (settings.showKeyboard === 'auto' && typeof window.matchMedia === 'function' && window.matchMedia('(pointer: coarse)').matches);
  const plaqueText = plaque && plaque.seq === task.seq ? plaque.text : null;

  return (
    <>
      <SessionHeader s={s} onExit={() => setExitOpen(true)} menuOpen={menuOpen} setMenuOpen={setMenuOpen} onLevel={onLevel} />
      <TaskView
        key={task.seq}
        s={s}
        plaque={plaqueText}
        showKeys={showKeys}
        dialogOpen={exitOpen || refOpen}
        menuOpen={menuOpen}
        closeMenu={() => setMenuOpen(false)}
        onExit={() => setExitOpen(true)}
        onRef={() => {
          session.markTableUsed();
          setRefOpen(true);
        }}
        answer={session.answer}
        hint={session.hint}
        next={session.next}
        starred={starred}
        onStar={() => lex && session.updateProgress((p) => toggleStar(p, lex.id))}
      />
      <Modal
        open={exitOpen}
        onClose={() => setExitOpen(false)}
        title={ru.session.exitTitle}
        actions={
          <>
            <Button
              variant="ghost"
              onClick={() => {
                setExitOpen(false);
                session.finish();
              }}
            >
              {ru.session.finishNow}
            </Button>
            <Button onClick={() => navigate('/')}>{ru.session.leave}</Button>
            <Button variant="primary" onClick={() => setExitOpen(false)} data-autofocus>
              {ru.session.stay}
            </Button>
          </>
        }
      >
        <p>{ru.session.exitText(s.mainAnswered, s.length)}</p>
        <p className="small muted">{ru.session.exitResume}</p>
      </Modal>
      {lex && (
        <Sheet open={refOpen} onClose={() => setRefOpen(false)} title={`${ru.session.refTitle}: ${lex.vzor}`}>
          {s.phase === 'question' && <p className="small muted">{ru.session.refFromTask}</p>}
          <VzorTable
            vzor={lex.vzor}
            caption
            groups
            highlight={s.phase === 'feedback' && (task.kind === 'form' || task.kind === 'sentence') ? task.cell : null}
          />
          <ButtonLink to={`/reference/${encodeURIComponent(lex.vzor)}`} variant="ghost" onClick={() => setRefOpen(false)}>
            {ru.session.openReference}
          </ButtonLink>
        </Sheet>
      )}
    </>
  );
}
