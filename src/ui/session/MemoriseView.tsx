/**
 * Stage 2 «Запомните» card (session phase 'memorise', SPEC §7.2): the cells of a new portion of the pattern word
 * with endings highlighted. Not graded; «К вопросам» shows the task, which then goes without the table.
 */
import { useEffect, useLayoutEffect, useRef } from 'react';
import type { MemoriseCard } from '../../domain/session';
import { PATTERNS } from '../../domain/vzory';
import { ru } from '../../i18n/ru';
import { Button, CaseBadge, GenderBadge, VzorBadge, WordForm } from '../components';

export function MemoriseView({
  card,
  dialogOpen,
  onDone,
  onExit,
}: {
  card: MemoriseCard;
  dialogOpen: boolean;
  onDone: () => void;
  onExit: () => void;
}) {
  const p = PATTERNS[card.vzor];
  const word = { lemma: p.forms.sg[0][0], vzor: card.vzor };
  const btn = useRef<HTMLButtonElement>(null);

  useLayoutEffect(() => {
    window.scrollTo(0, 0);
    btn.current?.focus({ preventScroll: true });
  }, []);

  const exitRef = useRef(onExit);
  useEffect(() => {
    exitRef.current = dialogOpen ? () => {} : onExit;
  });
  useEffect(() => {
    const h = (e: KeyboardEvent) => {
      if (e.key !== 'Escape' || e.defaultPrevented) return;
      e.preventDefault();
      exitRef.current();
    };
    window.addEventListener('keydown', h);
    return () => window.removeEventListener('keydown', h);
  }, []);

  return (
    <div className="s-wrap">
      <main className="s-main" id="main">
        <section className="card task memo" aria-labelledby="memo-q">
          <span className="task-meta">{ru.session.stageMeta(2, ru.stages[2].title, ru.session.memoTitle)}</span>
          <div className="word" lang="cs">
            {word.lemma}
          </div>
          <div className="badges">
            <GenderBadge gender={p.gender} />
            <VzorBadge vzor={card.vzor} />
          </div>
          <p className="ask" id="memo-q">
            {ru.session.memoAsk}
          </p>
          <ul className="memo-list">
            {card.cells.map((c) => (
              <li key={`${c.case}|${c.number}`}>
                <CaseBadge c={c.case} number={c.number} />
                <WordForm form={p.forms[c.number][c.case - 1]} lexeme={word} c={c.case} n={c.number} zero={false} />
              </li>
            ))}
          </ul>
          <p className="small muted">{ru.session.memoNote}</p>
          <div className="actions">
            <Button ref={btn} variant="primary" size="lg" onClick={onDone}>
              {ru.session.memoDone}
            </Button>
          </div>
        </section>
      </main>
    </div>
  );
}
