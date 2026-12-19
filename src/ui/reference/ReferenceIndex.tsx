import type { CSSProperties } from 'react';
import { Link } from 'react-router';
import { VZORY_BY_GENDER } from '../../domain/cases';
import { CHEATSHEETS } from '../../domain/cheatsheets';
import { vzorMastery } from '../../domain/mastery';
import { useAppStore } from '../../app/store';
import { GenderDot, ProgressBar } from '../components';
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
                    to={`/reference/${encodeURIComponent(v)}`}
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

      <h2 className="section-title">{T.chooseTitle}</h2>
      <section className="card stack-sm">
        <ul className="ref-notes">
          {T.chooseTips.map((t) => (
            <li key={t}>{t}</li>
          ))}
        </ul>
        <div className="ref-scroll">
          <table className="ref-plain">
            <caption className="sr-only">{T.chooseCaption}</caption>
            <thead>
              <tr>
                {T.chooseCols.map((h) => (
                  <th scope="col" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {T.chooseRows.map(([g, end, v, ex]) => (
                <tr key={v}>
                  <td>{g}</td>
                  <td>{end}</td>
                  <th scope="row">
                    <Link to={`/reference/${encodeURIComponent(v)}`} lang="cs">
                      {v}
                    </Link>
                  </th>
                  <td lang="cs">{ex}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <h2 className="section-title">{T.consTitle}</h2>
      <ul className="list card">
        {T.consonantRows.map(([name, letters, mn]) => (
          <li key={name}>
            <b>{name}</b>
            <span lang="cs">{letters}</span>
            <span className="small muted">{mn}</span>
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
