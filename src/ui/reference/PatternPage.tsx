import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import type { Vzor } from '../../domain/types';
import { PATTERNS } from '../../domain/vzory';
import { useDictionary } from '../../app/useData';
import c from '../screens/common.module.css';
import { GenderBadge, cx } from '../screens/common';
import { PatternTable } from './PatternTable';
import { ru } from '../../i18n/ru';
import s from './reference.module.css';

const T = ru.reference;

export function PatternPage({ vzor }: { vzor: Vzor }) {
  const p = PATTERNS[vzor];
  const [hide, setHide] = useState(false);
  const [groups, setGroups] = useState(false);
  const dict = useDictionary();
  const examples = useMemo(() => {
    if (dict.status !== 'ready') return [];
    return dict.data.byVzor[vzor]
      .filter((n) => !n.irregular)
      .sort((a, b) => a.rank - b.rank)
      .slice(0, 14);
  }, [dict, vzor]);

  return (
    <main className={c.container} id="main">
      <Link to="/reference" className={cx(c.small, c.link)}>{T.back}</Link>
      <div className={c.pageTitle}>
        <h1 lang="cs" className={s.vzorTitle}>{vzor}</h1>
        <GenderBadge gender={p.gender} />
      </div>
      <p className={c.muted}>{p.ruLabel}. {p.rule}.</p>

      <div className={c.row}>
        <button type="button" className={c.btn} aria-pressed={hide} onClick={() => setHide((h) => !h)}>
          {hide ? T.showForms : T.hideForms}
        </button>
        <label className={cx(s.check, hide && s.checkOff)}>
          <input type="checkbox" checked={groups && !hide} disabled={hide} onChange={(e) => setGroups(e.target.checked)} />
          <span className={c.small}>{T.groups}</span>
        </label>
      </div>

      <div className={c.card}>
        <PatternTable key={`${vzor}-${hide}`} forms={p.forms} vzor={vzor} lemma={vzor} hide={hide} groups={groups} />
        <p className={cx(c.small, c.muted)} style={{ marginTop: 'var(--space-2)' }}>
          {hide ? T.hideHint : T.showHint}
        </p>
      </div>

      {p.notes.length > 0 && (
        <section className={cx(c.card, c.stackSm)}>
          <h2>{T.notes}</h2>
          <ul className={s.notes}>{p.notes.map((n) => <li key={n}>{n}</li>)}</ul>
        </section>
      )}

      <section className={cx(c.card, c.stackSm)}>
        <h2>{T.examples}</h2>
        {dict.status === 'loading' && <p className={cx(c.small, c.muted)}>{T.searchLoading}</p>}
        {dict.status === 'error' && <p className={c.small}>{T.searchError} <button type="button" className={c.btn} onClick={dict.retry}>{T.retry}</button></p>}
        {dict.status === 'ready' && (
          <ul className={s.examples} lang="cs">
            {examples.map((n) => (
              <li key={n.id}>
                <span>{n.lemma}</span>
                {n.ru && <small lang="ru">{n.ru}</small>}
              </li>
            ))}
          </ul>
        )}
      </section>

      <Link className={cx(c.btn, c.btnPrimary, c.btnLg, c.btnBlock)} to={`/setup/3?vzor=${encodeURIComponent(vzor)}`}>
        {T.train}
      </Link>
    </main>
  );
}
