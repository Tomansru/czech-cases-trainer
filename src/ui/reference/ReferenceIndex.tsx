import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { CASES, CASE_INFO, VZORY_BY_GENDER } from '../../domain/cases';
import { CHEATSHEETS } from '../../domain/cheatsheets';
import { vzorMastery } from '../../domain/mastery';
import { useAppStore } from '../../app/store';
import { paths } from '../../app/routes';
import { GenderDot, ProgressBar, caseColor } from '../components';
import { WordSearch } from './WordSearch';
import { ru } from '../../i18n/ru';

const T = ru.reference;

const pct = (x: number) => Math.round(x * 100);

export function ReferenceIndex() {
  const { progress } = useAppStore();
  return (
    <main className="container" id="main">
      <div className="page-title">
        <h1>{T.title}</h1>
      </div>
      <WordSearch />

      {T.genderGroups.map((g) => (
        <section key={g.gender} aria-labelledby={`g-${g.gender}`}>
          <h2 className="section-title" id={`g-${g.gender}`}>
            <span className="row">
              <GenderDot gender={g.gender} />
              {g.title}
            </span>
          </h2>
          <ul className="ref-grid">
            {VZORY_BY_GENDER[g.gender].map((v) => {
              const pat = vzorMastery(progress, 'pattern', v);
              const app = vzorMastery(progress, 'apply', v);
              return (
                <li key={v}>
                  <Link
                    className="card card-link ref-item"
                    style={{ '--gc': `var(--g-${g.gender})` } as CSSProperties}
                    to={paths.pattern(v)}
                  >
                    <b lang="cs">{v}</b>
                    <small>{T.vzorNote[v]}</small>
                    <ProgressBar value={Math.max(pat, app)} label={T.masteryLabel(pct(pat), pct(app))} />
                    <small className="ref-prog">{T.mastery(pct(pat), pct(app))}</small>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <h2 className="section-title">{T.casesTitle}</h2>
      <p className="small muted">{T.casesHint}</p>
      <ul className="ref-grid ref-cases">
        {CASES.map((c) => (
          <li key={c}>
            <Link className="card card-link ref-item ref-case" style={caseColor(c)} to={paths.case(c)}>
              <b>{c}. pád</b>
              <small>
                <span lang="cs">{CASE_INFO[c].cs}</span> · {CASE_INFO[c].ru}
              </small>
            </Link>
          </li>
        ))}
      </ul>

      <h2 className="section-title">{T.consCardTitle}</h2>
      <Link className="card card-link stack-sm" to={paths.consonants}>
        <b>{T.consPage.title}</b>
        <p className="small muted">{T.consCardNote}</p>
      </Link>

      <h2 className="section-title">{T.cheatsheets}</h2>
      <ul className="card ref-sheets">
        {CHEATSHEETS.map((x) => (
          <li key={x.id}>
            <details>
              <summary>{x.title}</summary>
              <p className="small">{x.text}</p>
            </details>
          </li>
        ))}
      </ul>

      <h2 className="section-title">{T.alterTitle}</h2>
      <ul className="card ref-sheets">
        {T.alternations.map(([t, ex]) => (
          <li key={t}>
            <details>
              <summary>{t}</summary>
              <p className="small" lang="cs">
                {ex}
              </p>
            </details>
          </li>
        ))}
      </ul>
    </main>
  );
}
