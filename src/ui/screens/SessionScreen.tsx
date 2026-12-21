/**
 * /session — the exercise screen (SPEC §12.4, design «Сессия»): every task kind of the engine,
 * feedback states, supports panel by level, hint, manual level, exit with confirmation.
 * Keys: Enter — check / next, 1–4 (1–7) — options, H / Alt+H — hint, R — reference, Esc — exit.
 */
import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate } from 'react-router';
import type { LevelChoice, SessionState } from '../../domain/session';
import { changedSupportName } from '../../domain/hints';
import { toggleStar } from '../../domain/progress';
import { useAppStore } from '../../app/store';
import { loadSavedSession, useAppSession } from '../../app/sessionContext';
import { ru } from '../../i18n/ru';
import { Button, ButtonLink, Modal, Sheet, VzorTable } from '../components';
import { SessionHeader } from '../session/SessionHeader';
import { TaskView } from '../session/TaskView';
import { MemoriseView } from '../session/MemoriseView';
import '../session/session.css';
import { paths } from '../../app/routes';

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
    if (done) navigate(paths.summary, { replace: true });
  }, [done, navigate]);

  const onLevel = useCallback(
    (c: LevelChoice) => {
      if (!s?.task || (s.task.kind !== 'form' && s.task.kind !== 'sentence')) return;
      const t = s.task;
      const from = t.kind === 'sentence' && t.exam ? 6 : t.level;
      let text: string;
      if (c === 'exam') text = ru.session.plaqueExam;
      else if (c === 'auto') text = ru.session.plaqueAuto;
      else if (c > from) text = ru.session.plaqueUp(c, ru.levelNames[c], changedSupportName(from, c));
      else if (c < from) text = ru.session.plaqueDown(c, changedSupportName(from, c));
      else text = ru.session.plaqueManual(c, ru.levelNames[c]);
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
        <ButtonLink to={paths.home} variant="primary">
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
          <ButtonLink to={paths.home} variant="primary">
            {ru.toHome}
          </ButtonLink>
          {typeof s.config.stage === 'number' && <Link to={paths.setup(s.config.stage)}>{ru.stage.setup}</Link>}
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
      {s.phase === 'memorise' && s.memorise ? (
        <MemoriseView card={s.memorise} dialogOpen={exitOpen} onDone={session.memorised} onExit={() => setExitOpen(true)} />
      ) : (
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
      )}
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
            <Button onClick={() => navigate(paths.home)}>{ru.session.leave}</Button>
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
          <ButtonLink to={paths.pattern(lex.vzor)} variant="ghost" onClick={() => setRefOpen(false)}>
            {ru.session.openReference}
          </ButtonLink>
        </Sheet>
      )}
    </>
  );
}
