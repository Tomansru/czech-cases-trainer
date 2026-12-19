/** Session header (design `.s-head`): exit, progress bar, streak, hint level menu (L1–L6, «Авто», «Экзамен»). */
import { useEffect, useRef } from 'react';
import type { Level, SupportKey } from '../../domain/types';
import type { LevelChoice, SessionState } from '../../domain/session';
import { LEVEL_SUPPORTS, getLevelState, levelRange } from '../../domain/hints';
import { sessionProgress } from '../../domain/sessionSummary';
import { ru } from '../../i18n/ru';
import { IconButton, ProgressBar, Switch } from '../components';

function visibleList(l: Level): string {
  const on = (Object.keys(LEVEL_SUPPORTS[l]) as SupportKey[]).filter((k) => LEVEL_SUPPORTS[l][k]);
  return on.length ? ru.session.visible(on.map((k) => ru.session.supports[k]).join(', ')) : ru.session.noSupports;
}

export function SessionHeader({
  s,
  onExit,
  menuOpen,
  setMenuOpen,
  onLevel,
}: {
  s: SessionState;
  onExit: () => void;
  menuOpen: boolean;
  setMenuOpen: (v: boolean) => void;
  onLevel: (c: LevelChoice) => void;
}) {
  const p = sessionProgress(s);
  const task = s.task;
  const leveled = task && (task.kind === 'form' || task.kind === 'sentence') ? task : null;
  const wrap = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (!menuOpen) return;
    const onDown = (e: PointerEvent) => {
      if (wrap.current && !wrap.current.contains(e.target as Node)) setMenuOpen(false);
    };
    document.addEventListener('pointerdown', onDown);
    return () => document.removeEventListener('pointerdown', onDown);
  }, [menuOpen, setMenuOpen]);

  let levelUi = null;
  if (leveled) {
    const [lo, hi] = levelRange(leveled.scope);
    const levels: Level[] = [];
    for (let l = lo; l <= hi; l++) levels.push(l as Level);
    const exam = s.config.stage === 6;
    const isExam = leveled.kind === 'sentence' && !!leveled.exam;
    const st = getLevelState(leveled.scope, s.progress);
    const auto = st.auto && !isExam;
    const current: LevelChoice = isExam ? 'exam' : leveled.level;
    levelUi = (
      <div className="level-wrap" ref={wrap}>
        <button
          type="button"
          className="level-btn"
          aria-expanded={menuOpen}
          aria-haspopup="menu"
          title={ru.session.levelTitle}
          onClick={() => setMenuOpen(!menuOpen)}
        >
          {isExam ? ru.session.exam : `L${leveled.level}`}
          <small>{auto ? ru.session.auto : ru.session.manual}</small>
        </button>
        {menuOpen && (
          <div className="level-menu" role="menu" aria-label={ru.session.levelTitle}>
            <Switch checked={auto} label={ru.session.autoSwitch} onChange={(v) => onLevel(v ? 'auto' : leveled.level)} />
            {levels.map((l) => (
              <button key={l} type="button" role="menuitemradio" aria-checked={current === l} onClick={() => onLevel(l)}>
                <b>L{l}</b>
                <span>{ru.levelNames[l]}</span>
                <small>{visibleList(l)}</small>
              </button>
            ))}
            {exam && (
              <button type="button" role="menuitemradio" aria-checked={isExam} onClick={() => onLevel('exam')}>
                <b>{ru.session.exam}</b>
                <span>{ru.session.examName}</span>
                <small>{ru.session.examSub}</small>
              </button>
            )}
          </div>
        )}
      </div>
    );
  }

  return (
    <header className="s-head">
      <div className="s-head-inner">
        <IconButton icon="close" label={ru.session.exit} onClick={onExit} />
        <div className="s-progress">
          <ProgressBar
            value={p.total ? p.done / p.total : 0}
            label={ru.session.progress}
            color={p.part === 'errors' ? 'var(--err)' : undefined}
            progressbar={{ now: p.done, max: p.total || p.done }}
          />
          <small>
            {p.part === 'errors' ? `${ru.session.errorsPart} · ` : ''}
            {ru.session.progressText(p.done, p.total)}
          </small>
        </div>
        <span className="streak" title={ru.session.streakTitle}>
          <span className="streak-word">{ru.session.streak} </span>
          <b>{s.streak}</b>
        </span>
        {levelUi}
      </div>
    </header>
  );
}
