/** /reference/consonants/ — hard / soft / ambiguous consonants, the y/i rule and how the final consonant picks the pattern. */
import { Link } from 'react-router';
import { paths } from '../../app/routes';
import { Breadcrumbs, ButtonLink } from '../components';
import { ru } from '../../i18n/ru';

const T = ru.reference;
const P = T.consPage;
/** stage 1 «Согласные и выбор образца»: the theory paragraphs */
const [intro, ...pickRules] = ru.stageHow[1];

export function ConsonantsPage() {
  return (
    <main className="container" id="main">
      <Breadcrumbs items={[{ label: T.title, to: paths.reference }, { label: P.crumb }]} />
      <div className="page-title">
        <h1>{P.title}</h1>
      </div>
      <p>{intro}</p>

      <h2 className="section-title">{P.groups}</h2>
      <section className="card">
        <div className="ref-scroll">
          <table className="ref-plain">
            <thead>
              <tr>
                {P.groupCols.map((h) => (
                  <th scope="col" key={h}>
                    {h}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {T.consonantRows.map(([name, letters, rule]) => (
                <tr key={name}>
                  <th scope="row">{name}</th>
                  <td lang="cs">
                    <b>{letters}</b>
                  </td>
                  <td>{rule}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <h2 className="section-title">{P.pick}</h2>
      <section className="card stack-sm">
        {pickRules.map((t) => (
          <p key={t}>{t}</p>
        ))}
      </section>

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
                    <Link to={paths.pattern(v)} lang="cs">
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

      <div className="ref-actions">
        <ButtonLink variant="primary" size="lg" block to={paths.setup(1)}>
          {P.train}
        </ButtonLink>
      </div>
    </main>
  );
}
