/** The task card (design `.card.task`): meta line, word / sentence, badges with hidden supports, the question. */
import type { ReactNode } from 'react';
import type { CasePair, ClassifyTask, FormTask, ReverseTask, SentenceTask, Supports, TableTask, Task } from '../../domain/types';
import type { SessionState } from '../../domain/session';
import { triggerLabel } from '../../domain/templates';
import { levelChoices } from '../../domain/hints';
import { ru } from '../../i18n/ru';
import { Badge, CaseBadge, GenderBadge, HiddenBadge, Icon, NumberBadge, TriggerBadge, VzorBadge, WordForm } from '../components';

const STEP_LABEL = ru.session.steps;

function metaLine(s: SessionState, task: Task): string {
  const st = s.config.stage;
  const ex = task.exercise;
  // stage 2 has a single level: nothing to report
  const leveled = (task.kind === 'form' || task.kind === 'sentence') && !(task.kind === 'sentence' && task.exam) && levelChoices(task.scope).length > 0;
  const lvl = leveled ? ` · L${task.level}` : '';
  if (st === 'review') return `${ru.session.reviewMeta} · ${ex}${lvl}`;
  return ru.session.stageMeta(st, ru.stages[st].title, ex) + lvl;
}

function Meta({ s, task, extra }: { s: SessionState; task: Task; extra?: ReactNode }) {
  return (
    <div className="row">
      <span className="task-meta">
        {metaLine(s, task)}
        {task.origin !== 'main' && <span className="origin-tag">· {ru.session.origin[task.origin]}</span>}
      </span>
      {extra && (
        <>
          <span className="spacer" />
          {extra}
        </>
      )}
    </div>
  );
}

/** «род / образец / падеж / число» badges; hidden supports are dashed `?` badges (design `hidden()`). */
function SupportBadges({
  task,
  supports,
  showCase = true,
  showNumber = true,
}: {
  task: FormTask | SentenceTask;
  supports: Supports;
  showCase?: boolean;
  showNumber?: boolean;
}) {
  const S = ru.session.supports;
  return (
    <>
      {supports.gender ? <GenderBadge gender={task.lexeme.gender} /> : <HiddenBadge label={S.gender} />}
      {supports.vzor ? <VzorBadge vzor={task.lexeme.vzor} /> : <HiddenBadge label={S.vzor} />}
      {showCase && (supports.caseName ? <CaseBadge c={task.cell.case} /> : <HiddenBadge label={S.caseName} />)}
      {showNumber && <NumberBadge number={task.cell.number} />}
    </>
  );
}

/** Sentence with the slot (design `renderSentence`): trigger highlight (O5), given words dotted, filled slot after the answer. */
export function SentenceText({
  task,
  trigger,
  fill,
  bad,
}: {
  task: SentenceTask;
  trigger: boolean;
  fill?: boolean;
  bad?: boolean;
}) {
  return (
    <div className="sentence" lang="cs">
      {task.parts.map((p, i) => {
        if (p.kind === 'slot') {
          return fill ? (
            <span key={i} className={`slot filled${bad ? ' bad' : ''}`}>
              <WordForm form={task.answers[0]} lexeme={task.lexeme} c={task.cell.case} n={task.cell.number} zero={false} />
            </span>
          ) : (
            <span key={i} className="slot" aria-label={ru.session.slot}>
              {'\u00a0'}
            </span>
          );
        }
        if (p.kind === 'agr')
          return (
            <span key={i} className="given" title={ru.session.givenTitle}>
              {p.text}
            </span>
          );
        if (p.trigger && trigger)
          return (
            <span key={i} className="trg">
              {p.text}
            </span>
          );
        return <span key={i}>{p.text}</span>;
      })}
    </div>
  );
}

function triggerText(task: SentenceTask, withCase: boolean): string {
  const fromText = task.parts
    .filter((p) => p.trigger)
    .map((p) => p.text)
    .join('')
    .replace(/\s+/g, ' ')
    .trim();
  const k = fromText || triggerLabel(task.triggerKey);
  return withCase ? `${k} + ${task.cell.case}. pád` : k;
}

/** E0.2 Czech sentence: the noun in brackets (question) or its correct form with the ending highlighted (answered). */
function PairSentence({ pair, filled }: { pair: CasePair; filled?: null | { bad: boolean } }) {
  const [before, after] = pair.cs.split('{slot}');
  const atStart = before === '';
  const cap = (w: string) => (atStart ? w[0].toLocaleUpperCase('cs') + w.slice(1) : w);
  const lexeme = { vzor: pair.vzor, lemma: cap(pair.lemma) };
  return (
    <div className="sentence" lang="cs">
      {before}
      {filled ? (
        <span className={`slot filled${filled.bad ? ' bad' : ''}`}>
          <WordForm form={cap(pair.form)} lexeme={lexeme} c={pair.case} n={pair.number} zero={false} />
        </span>
      ) : (
        <span className="pair-lemma">[{cap(pair.lemma)}]</span>
      )}
      {after}
    </div>
  );
}

/** Russian sentence with the **highlighted** word in bold. */
function RuWithBold({ text }: { text: string }) {
  return (
    <>
      {text.split('**').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : <span key={i}>{part}</span>))}
    </>
  );
}

function PairCard({ s, task, pair, filled }: { s: SessionState; task: ClassifyTask; pair: CasePair; filled: null | { bad: boolean } }) {
  return (
    <section className="card task" aria-labelledby="task-q">
      <Meta s={s} task={task} />
      <PairSentence pair={pair} filled={filled} />
      <p className="ru-frame">
        <RuWithBold text={pair.ru} />
      </p>
      {pair.number === 'pl' && (
        <div className="badges">
          <NumberBadge number="pl" />
        </div>
      )}
      <p className="ask" id="task-q">
        {ru.tasks.classifyPrompt[task.exercise]}
      </p>
    </section>
  );
}

function ClassifyCard({ s, task, filled }: { s: SessionState; task: ClassifyTask; filled: null | { bad: boolean } }) {
  if (task.pair) return <PairCard s={s} task={task} pair={task.pair} filled={filled} />;
  const sub = task.subject;
  let subject: ReactNode = null;
  if (sub) {
    const [a, b] = sub.highlight ?? [sub.text.length, sub.text.length];
    subject = (
      <div className="word" lang="cs">
        {sub.text.slice(0, a)}
        {b > a && <span className="last">{sub.text.slice(a, b)}</span>}
        {sub.text.slice(b)}
      </div>
    );
  }
  return (
    <section className="card task" aria-labelledby="task-q">
      <Meta s={s} task={task} />
      <p className="ask" id="task-q">
        {ru.tasks.classifyPrompt[task.exercise]}
      </p>
      {subject}
      {task.lexeme?.ru && <div className="tr">{task.lexeme.ru}</div>}
      {task.lexeme && task.exercise !== 'E1.2' && (
        <div className="badges">
          <GenderBadge gender={task.lexeme.gender} />
          {task.genitive && (
            <Badge>
              {ru.tasks.genitiveGiven} <b lang="cs">{task.genitive}</b>
            </Badge>
          )}
        </div>
      )}
    </section>
  );
}

function FormCard({ s, task, supports }: { s: SessionState; task: FormTask; supports: Supports }) {
  const cell = task.cell;
  return (
    <section className="card task" aria-labelledby="task-q">
      <Meta s={s} task={task} />
      <div className="word" lang="cs">
        {task.lexeme.lemma}
      </div>
      {task.lexeme.ru && <div className="tr">{task.lexeme.ru}</div>}
      <div className="badges">
        <SupportBadges task={task} supports={supports} />
        {task.lexeme.irregular && <Badge tone="exc">{ru.session.irregular}</Badge>}
      </div>
      <p className="ask" id="task-q">
        {task.mode === 'choice' ? ru.session.chooseForm : ru.session.putCase}{' '}
        <b>{supports.caseName ? `${cell.case}. pád` : ru.session.neededCase}</b>, {ru.numberCol[cell.number]}
      </p>
    </section>
  );
}

function TableCard({ s, task }: { s: SessionState; task: TableTask }) {
  const isPattern = task.layer === 'pattern';
  return (
    <section className="card task" aria-labelledby="task-q">
      <Meta s={s} task={task} />
      <p className="ask" id="task-q">
        {isPattern ? ru.session.tableAsk : ru.session.tableAskWord}
      </p>
      <div className="row">
        <span className="word" lang="cs" style={{ margin: 0 }}>
          {task.lexeme.lemma}
        </span>
        <GenderBadge gender={task.lexeme.gender} />
        {!isPattern && <VzorBadge vzor={task.lexeme.vzor} />}
      </div>
      {task.lexeme.ru && <div className="tr">{task.lexeme.ru}</div>}
      <p className="muted small">{ru.session.tableNote}</p>
    </section>
  );
}

function ReverseCard({ s, task }: { s: SessionState; task: ReverseTask }) {
  return (
    <section className="card task" aria-labelledby="task-q">
      <Meta s={s} task={task} />
      <p className="ask" id="task-q">
        {ru.session.gridAsk}
      </p>
      <div className="word" lang="cs">
        {task.form}
      </div>
      <div className="badges">
        <span lang="cs" className="muted">
          {task.lexeme.lemma}
          {task.lexeme.ru ? ` · ${task.lexeme.ru}` : ''}
        </span>
        <GenderBadge gender={task.lexeme.gender} />
        <VzorBadge vzor={task.lexeme.vzor} />
      </div>
    </section>
  );
}

function SentenceCard({
  s,
  task,
  supports,
  filled,
}: {
  s: SessionState;
  task: SentenceTask;
  supports: Supports;
  filled: null | { bad: boolean };
}) {
  const multi = task.steps.length > 1 || s.config.stage === 6;
  const stepState = (i: number): string => {
    const r = s.stepResults[i];
    if (r) return r.correct ? 'ok' : 'err';
    if (s.phase === 'feedback') {
      const f = s.feedback;
      return f && f.status !== 'wrong' && !f.gaveUp ? 'ok' : 'err';
    }
    return i === s.stepIndex ? 'cur' : '';
  };
  const allSteps: { key: string; label: string; idx: number | null }[] = [];
  if (multi && !task.exam) {
    if (task.steps.includes('vzor')) allSteps.push({ key: 'vzor', label: STEP_LABEL.vzor, idx: task.steps.indexOf('vzor') });
    allSteps.push(
      task.steps.includes('case')
        ? { key: 'case', label: STEP_LABEL.case, idx: task.steps.indexOf('case') }
        : { key: 'case', label: STEP_LABEL.caseGiven, idx: null },
    );
    if (task.steps.includes('form')) allSteps.push({ key: 'form', label: STEP_LABEL.form, idx: task.steps.indexOf('form') });
  }
  const hasAgr = task.parts.some((p) => p.kind === 'agr');
  return (
    <section className="card task" aria-labelledby="task-q">
      <Meta
        s={s}
        task={task}
        extra={
          task.exam ? (
            <Badge>
              <Icon name="clock" size="sm" /> {ru.session.examBadge}
            </Badge>
          ) : undefined
        }
      />
      {allSteps.length > 1 && (
        <ol className="stepper" aria-label={ru.session.stepper}>
          {allSteps.map((st, i) => {
            const cls = st.idx === null ? 'given' : stepState(st.idx);
            return (
              <li key={st.key} className={cls} aria-current={cls === 'cur' ? 'step' : undefined}>
                <span className="st">
                  {cls === 'ok' && <Icon name="check" size="sm" />}
                  {cls === 'err' && <Icon name="cross" size="sm" />}
                  {i + 1}. {st.label}
                </span>
              </li>
            );
          })}
        </ol>
      )}
      <h2 className="sr-only" id="task-q">
        {ru.session.sentenceTask}
      </h2>
      <SentenceText task={task} trigger={supports.trigger} fill={!!filled} bad={filled?.bad} />
      <p className="ru-frame">{task.ru}</p>
      {hasAgr && (
        <p className="given-note">
          <i aria-hidden="true" />
          {ru.session.given}
        </p>
      )}
      <div className="lemma-line">
        <span className="lem" lang="cs">
          {task.lexeme.lemma}
        </span>
        {task.lexeme.ru && <span className="muted">· {task.lexeme.ru}</span>}
      </div>
      <div className="badges">
        <SupportBadges task={task} supports={supports} showNumber={task.showNumber} />
        {supports.trigger ? (
          <TriggerBadge>
            <b lang="cs">{triggerText(task, supports.caseName)}</b>
          </TriggerBadge>
        ) : (
          <HiddenBadge label={ru.session.supports.trigger} />
        )}
      </div>
    </section>
  );
}

export function TaskCard({ s, filled }: { s: SessionState; filled?: null | { bad: boolean } }) {
  const task = s.task!;
  const supports = s.supports;
  switch (task.kind) {
    case 'classify':
      return <ClassifyCard s={s} task={task} filled={filled ?? null} />;
    case 'form':
      return <FormCard s={s} task={task} supports={supports ?? task.supports} />;
    case 'table':
      return <TableCard s={s} task={task} />;
    case 'reverse':
      return <ReverseCard s={s} task={task} />;
    case 'sentence':
      return <SentenceCard s={s} task={task} supports={supports ?? task.supports} filled={filled ?? null} />;
  }
}

