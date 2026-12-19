import { useMemo, useState } from 'react';
import { Link } from 'react-router';
import type { Vzor } from '../../domain/types';
import { PATTERNS } from '../../domain/vzory';
import { useDictionary } from '../../app/useData';
import { Badge, Button, ButtonLink, Checkbox, GenderBadge, VzorTable } from '../components';
import { ru } from '../../i18n/ru';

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
    <main className="container" id="main">
      <Link to="/reference" className="back-link">
        {T.back}
      </Link>
      <div className="page-title">
        <h1 lang="cs" className="ref-vzor-title">
          {vzor}
        </h1>
        <GenderBadge gender={p.gender} />
      </div>
      <p className="muted">
        {p.ruLabel}. {p.rule}.
      </p>

      <div className="row">
        <Button aria-pressed={hide} onClick={() => setHide((h) => !h)}>
          {hide ? T.showForms : T.hideForms}
        </Button>
        <Checkbox checked={groups && !hide} disabled={hide} onChange={setGroups} label={T.groups} />
      </div>

      <div className="card stack-sm">
        <VzorTable vzor={vzor} hideForms={hide} groups={groups} className="ref-ptable" />
        <p className="small muted">{hide ? T.hideHint : T.showHint}</p>
      </div>

      {p.notes.length > 0 && (
        <section className="card stack-sm">
          <h2>{T.notes}</h2>
          <ul className="ref-notes">
            {p.notes.map((n) => (
              <li key={n}>{n}</li>
            ))}
          </ul>
        </section>
      )}

      <section className="card stack-sm">
        <h2>{T.examples}</h2>
        {dict.status === 'loading' && <p className="small muted">{ru.loadingDict}</p>}
        {dict.status === 'error' && (
          <p className="small row">
            {T.searchError}
            <Button onClick={dict.retry}>{ru.retry}</Button>
          </p>
        )}
        {dict.status === 'ready' && (
          <ul className="ref-examples" lang="cs">
            {examples.map((n) => (
              <li key={n.id}>
                <Badge>
                  {n.lemma}
                  {n.ru && <small lang="ru">{n.ru}</small>}
                </Badge>
              </li>
            ))}
          </ul>
        )}
      </section>

      <ButtonLink variant="primary" size="lg" block to={`/setup/3?vzor=${encodeURIComponent(vzor)}`}>
        {T.train}
      </ButtonLink>
    </main>
  );
}
