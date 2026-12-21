import { useState } from 'react';
import { Link } from 'react-router';
import type { Vzor } from '../../domain/types';
import { PATTERNS } from '../../domain/vzory';
import { vzorExamples } from '../../data/vzorExamples';
import { paths } from '../../app/routes';
import { Badge, Breadcrumbs, Button, ButtonLink, Checkbox, GenderBadge, VzorTable } from '../components';
import { ru } from '../../i18n/ru';

const T = ru.reference;

export function PatternPage({ vzor }: { vzor: Vzor }) {
  const p = PATTERNS[vzor];
  const [hide, setHide] = useState(false);
  const [groups, setGroups] = useState(false);
  const examples = vzorExamples(vzor);

  return (
    <main className="container" id="main">
      <Breadcrumbs items={[{ label: T.title, to: paths.reference }, { label: T.patternCrumb(vzor) }]} />
      <div className="page-title">
        <h1 className="ref-vzor-title">
          <span lang="cs">{vzor}</span>
          <span className="sr-only"> — {T.patternSub}</span>
        </h1>
        <GenderBadge gender={p.gender} />
      </div>
      <p className="muted">
        {p.ruLabel}. {p.rule}. <Link to={paths.consonants}>{T.chooseLink}</Link>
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

      {examples.length > 0 && (
        <section className="card stack-sm">
          <h2>{T.examples}</h2>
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
        </section>
      )}

      <ButtonLink variant="primary" size="lg" block to={paths.setup(3, { vzor })}>
        {T.train}
      </ButtonLink>
    </main>
  );
}
