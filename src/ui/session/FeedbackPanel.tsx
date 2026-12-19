/** Feedback block under the task (design `.fb ok|warn|err`): verdict, forms, explanations, rules, trap, cheat sheet, actions. */
import { forwardRef, type ReactNode } from 'react';
import type { Feedback, StepResult } from '../../domain/session';
import type { CaseNumber, CasePair, Task } from '../../domain/types';
import { sameAsRussian } from '../../domain/data/stage0';
import { CASE_INFO } from '../../domain/cases';
import { ru } from '../../i18n/ru';
import { Badge, Button, FormText, Icon, Kbd, VzorTable, WordForm } from '../components';
import { SentenceText } from './TaskCard';

export type FbKind = 'ok' | 'warn' | 'err';

/** Stage 6: the form is right but an earlier step (vzor / case) was wrong. */
function formOkStepWrong(f: Feedback): boolean {
  return !f.gaveUp && !!f.form && f.form.status !== 'wrong' && !!f.steps?.some((s) => !s.correct);
}

export function feedbackKind(f: Feedback): FbKind {
  if (f.gaveUp) return 'err';
  if (formOkStepWrong(f)) return 'warn';
  if (f.form?.verdict.kind === 'diacritics' || f.status === 'diacritics') return 'warn';
  return f.status === 'wrong' ? 'err' : 'ok';
}

function verdictTitle(f: Feedback, task: Task): string {
  if (f.gaveUp) return ru.fb.shown;
  if (task.kind === 'table' && f.table) {
    const ok = f.table.cells.filter((c) => c.status !== 'wrong').length;
    return ru.fb.tableScore(ok, f.table.cells.length);
  }
  if (formOkStepWrong(f)) return ru.fb.formOkStepWrong;
  if (f.status === 'diacritics') return ru.fb.diacritics;
  if (f.form?.verdict.kind === 'diacritics') return ru.fb.almost;
  return f.status === 'wrong' ? ru.fb.wrong : ru.fb.correct;
}

const cellsText = (cells: CaseNumber[]) => cells.map((c) => ru.cellLabel(c.case, c.number)).join(', ');

export function StepResultBox({ r, next, nextRef, onNext }: { r: StepResult; next: string; nextRef?: React.Ref<HTMLButtonElement>; onNext: () => void }) {
  const expected =
    r.step === 'case' ? `${r.expected}${/^\d$/.test(r.expected) ? '. pád' : ''}` : r.expected;
  return (
    <>
      <div className={`step-res ${r.correct ? 'ok' : 'err'}`} role="status">
        <Icon name={r.correct ? 'check' : 'cross'} />
        <span>
          {r.correct ? ru.session.stepOkPre : ru.session.stepErrPre}{' '}
          <b lang={r.step === 'vzor' ? 'cs' : undefined}>{expected}</b>. {r.explain}
          {!r.correct && <> {ru.session.stepOneTry}</>}
        </span>
      </div>
      <Button ref={nextRef} variant="primary" size="lg" block onClick={onNext} id="next-btn">
        {next} <Kbd>Enter</Kbd>
      </Button>
    </>
  );
}

/** E0.2 feedback: Russian vs Czech case, what governs it, and the trap when they differ. */
function PairNotes({ pair }: { pair: CasePair }) {
  const same = sameAsRussian(pair);
  return (
    <>
      <p className="pair-compare">
        {ru.fb.inRussian} <b>{ru.ruCase[pair.ruCase]}</b> → {ru.fb.inCzech}{' '}
        <b lang="cs">
          {pair.case}. pád
        </b>
        {pair.case === 5 && <span className="muted"> {ru.fb.noVocative}</span>}
      </p>
      <p className="small">
        <b>{ru.fb.why}</b> {pair.why}
      </p>
      {same ? (
        <p className="small same-note">
          <Icon name="check" size="sm" /> {ru.fb.sameAsRu}
        </p>
      ) : (
        <div className="trap">
          <h3>
            <Icon name="alert" size="sm" /> {ru.fb.trap}
          </h3>
          <p className="small">{pair.trap}</p>
        </div>
      )}
    </>
  );
}

export interface FeedbackActions {
  onNext: () => void;
  onReference: () => void;
  onStar?: () => void;
  starred?: boolean;
}

export const FeedbackPanel = forwardRef<HTMLButtonElement, { feedback: Feedback; task: Task; actions: FeedbackActions }>(
  function FeedbackPanel({ feedback: f, task, actions }, nextRef) {
    const kind = feedbackKind(f);
    const isErr = kind !== 'ok';
    let body: ReactNode = null;

    if (task.kind === 'classify' && f.classify) {
      const c = f.classify;
      const label = (id: string) => {
        const o = task.options.find((x) => x.id === id);
        if (task.options.length === 7 && /^\d$/.test(id)) return `${id}. pád · ${CASE_INFO[Number(id) as 1].ru}`;
        return o?.label ?? id;
      };
      body = (
        <>
          <div className="fb-row">
            <span className="k">{ru.fb.correctAnswer}</span>
            <b className="fb-answer" lang={task.exercise >= 'E1.3' ? 'cs' : undefined}>
              {c.correct.map(label).join(' / ')}
            </b>
          </div>
          {!f.correct && c.chosen && (
            <div className="fb-row">
              <span className="k">{ru.fb.yourAnswer}</span>
              <span className="strike">{label(c.chosen)}</span>
            </div>
          )}
          {task.exercise === 'E1.1' || task.exercise === 'E1.2' ? (
            <div className="row" style={{ gap: 6 }}>
              {task.options.map((o) => (
                <Badge key={o.id} className={c.correct.includes(o.id) ? 'is-right' : undefined}>
                  {o.label}: <span lang="cs">{ru.consonants[o.id as 'hard']}</span>
                </Badge>
              ))}
            </div>
          ) : null}
          {task.pair ? <PairNotes pair={task.pair} /> : <p>{c.explain}</p>}
        </>
      );
    } else if (task.kind === 'table' && f.table) {
      body = (
        <>
          <div className="legend">
            <span>
              <i className="sw sw-ok" />
              {ru.fb.legendOk}
            </span>
            <span>
              <i className="sw sw-warn" />
              {ru.fb.legendDia}
            </span>
            <span>
              <i className="sw sw-err" />
              {ru.fb.legendErr}
            </span>
          </div>
          {isErr && (
            <details>
              <summary>{ru.fb.miniTablePlain(task.lexeme.vzor)}</summary>
              <VzorTable vzor={task.lexeme.vzor} compact />
            </details>
          )}
        </>
      );
    } else if (task.kind === 'reverse' && f.reverse) {
      body = (
        <>
          <p>
            <b lang="cs">{task.form}</b> — {ru.fb.isCell(cellsText(task.correctCells))}
          </p>
          {isErr && (
            <div className="legend">
              <span>
                <i className="sw sw-miss" />
                {ru.fb.legendMiss}
              </span>
              <span>
                <i className="sw sw-err" />
                {ru.fb.legendExtra}
              </span>
            </div>
          )}
          <details>
            <summary>{ru.fb.miniTablePlain(task.lexeme.vzor)}</summary>
            <VzorTable vzor={task.lexeme.vzor} compact groups />
          </details>
        </>
      );
    } else if (task.kind === 'form' || task.kind === 'sentence') {
      const ff = f.form;
      const sf = f.sentence;
      const cell = task.cell;
      const cellLabel = ru.cellLabel(cell.case, cell.number);
      const showInput = ff && ff.input.trim() && !f.gaveUp && ff.status !== 'correct';
      body = (
        <>
          {sf && sf.chain.length > 1 && task.kind === 'sentence' && (task.steps.length > 1 || !task.steps.includes('form')) && (
            <>
              <div className="chain">
                {sf.chain.map((l, i) => (
                  <span key={i} style={{ display: 'contents' }}>
                    {i > 0 && <span className="sep">·</span>}
                    <span className={`link${l.correct === null ? '' : l.correct ? ' ok' : ' err'}`}>
                      {l.correct !== null && <Icon name={l.correct ? 'check' : 'cross'} size="sm" />}
                      <span lang="cs">
                        {l.label} <b>{l.value}</b>
                      </span>
                    </span>
                  </span>
                ))}
              </div>
              {f.steps?.some((s) => !s.correct) && task.kind === 'sentence' && task.steps.includes('form') && (
                <p className="small muted">{ru.fb.stepWrong(f.steps.findIndex((s) => !s.correct) + 1)}</p>
              )}
            </>
          )}
          <div className="fb-row">
            <span className="k">{ru.fb.correctForm}</span>
            <span className="fb-form">
              <WordForm form={ff?.expected ?? task.answers} lexeme={task.lexeme} c={cell.case} n={cell.number} />
            </span>
            <span className="muted small">{cellLabel}</span>
          </div>
          {showInput && ff.status === 'wrong' && ff.verdict.kind !== 'diacritics' && (
            <div className="fb-row">
              <span className="k">{ru.fb.yourAnswer}</span>
              <span className="strike your" lang="cs">
                {ff.input}
              </span>
              {ff.inputCells && ff.inputCells.length > 0 && <Badge>{ru.fb.isCell(cellsText(ff.inputCells))}</Badge>}
              {ff.russism && <Badge tone="exc">{ru.fb.russism} {ff.russism}</Badge>}
            </div>
          )}
          {ff?.variantNote && <p className="small">{ff.variantNote}</p>}
          {ff && ff.verdict.kind === 'diacritics' && (
            <p className="small">
              {ff.status === 'diacritics' ? ru.fb.diaNote : ru.fb.strictNote}{' '}
              <span className="strike" lang="cs">
                {ff.input}
              </span>{' '}
              → <b lang="cs">{ff.expected[0]}</b>
            </p>
          )}
          {ff && ff.verdict.kind === 'wrong' && ff.verdict.reason === 'lengthMatters' && <p className="small">{ru.fb.lengthNote}</p>}
          {sf && task.kind === 'sentence' && (
            <>
              {task.steps.includes('form') ? null : <SentenceText task={task} trigger fill bad={isErr} />}
              {sf.wrongCaseNote && <p>{sf.wrongCaseNote}</p>}
              <p className="small">
                <b>{ru.fb.why}</b> {sf.why}
              </p>
              {sf.ruTrap && (isErr || task.level <= 2) && (
                <div className="trap">
                  <h3>
                    <Icon name="alert" size="sm" /> {ru.fb.trap}
                  </h3>
                  <p className="small">{sf.ruTrap}</p>
                </div>
              )}
              {sf.contrastExample && isErr && (
                <p className="small muted" lang="cs">
                  {ru.fb.compare} {sf.contrastExample}
                </p>
              )}
            </>
          )}
          {ff?.pattern && !task.lexeme.id.startsWith('vzor:') && (isErr || ('level' in task && task.level <= 3)) && (
            <div className="fb-row">
              <span className="k">{ru.fb.asPattern}</span>
              <span lang="cs">
                {ru.fb.like} <b>{ff.pattern.vzor}</b> → <FormText stem={ff.pattern.split.stem} ending={ff.pattern.split.ending} />
              </span>
            </div>
          )}
          {isErr &&
            ff?.rules.map((r) => (
              <div className="rule" key={r.id}>
                <h3>{r.title}</h3>
                <p>{r.text}</p>
                {r.examples.length > 0 && (
                  <p className="ex" lang="cs">
                    {r.examples.join(', ')}
                  </p>
                )}
              </div>
            ))}
          {isErr && ff?.cheat && (
            <p className="cheat">
              <Icon name="bulb" size="sm" />
              <span>
                <b>{ru.fb.cheat}</b> {ff.cheat.title}: {ff.cheat.text}
              </span>
            </p>
          )}
          {isErr && (
            <details>
              <summary>{ru.fb.miniTable(task.lexeme.vzor)}</summary>
              <VzorTable vzor={task.lexeme.vzor} highlight={cell} compact />
            </details>
          )}
          {f.hinted && !f.gaveUp && f.status !== 'wrong' && <p className="small muted">{ru.fb.hintedNote}</p>}
        </>
      );
    }

    const lexemeId = 'lexeme' in task && task.lexeme ? task.lexeme.id : null;
    const canStar = !!lexemeId && !lexemeId.startsWith('vzor:') && !!actions.onStar;
    return (
      <section className={`fb ${kind}`} aria-labelledby="verdict">
        <div className="verdict" id="verdict">
          <span className="vi">
            <Icon name={kind === 'ok' ? 'check' : kind === 'warn' ? 'alert' : 'cross'} />
          </span>
          <span>{verdictTitle(f, task)}</span>
          {f.hinted && !f.gaveUp && <span className="vsub">· {ru.fb.withHint}</span>}
        </div>
        {body}
        <div className="fb-actions">
          <Button ref={nextRef} variant="primary" size="lg" onClick={actions.onNext} id="next-btn">
            {ru.session.next} <Kbd>Enter</Kbd>
          </Button>
          {'lexeme' in task && task.lexeme && (
            <Button icon="book" onClick={actions.onReference}>
              {ru.fb.reference} <Kbd>R</Kbd>
            </Button>
          )}
          {canStar && (
            <Button
              variant="ghost"
              icon="star"
              className={actions.starred ? 'star-on' : undefined}
              aria-pressed={!!actions.starred}
              onClick={actions.onStar}
            >
              {actions.starred ? ru.fb.starred : ru.fb.star}
            </Button>
          )}
        </div>
      </section>
    );
  },
);
