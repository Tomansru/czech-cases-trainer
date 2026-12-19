import { Link } from 'react-router';
import { VZORY_BY_GENDER } from '../../domain/cases';
import { CHEATSHEETS } from '../../domain/cheatsheets';
import { vzorMastery } from '../../domain/mastery';
import { useAppStore } from '../../app/store';
import c from '../screens/common.module.css';
import { GENDER_DOT, GENDER_VAR, cx } from '../screens/common';
import { WordSearch } from './WordSearch';
import { ru } from '../../i18n/ru';
import s from './reference.module.css';

const T = ru.reference;

const pct = (x: number) => Math.round(x * 100);

export function ReferenceIndex() {
  const { progress } = useAppStore();
  return (
    <main className={c.container} id="main">
      <div className={c.pageTitle}><h1>{T.title}</h1></div>
      <WordSearch />

      {T.genderGroups.map((g) => (
        <section key={g.gender} aria-labelledby={`g-${g.gender}`}>
          <h2 className={c.sectionTitle} id={`g-${g.gender}`}>
            <span className={c.row}>
              <span className={cx(c.gdot, GENDER_DOT[g.gender])} aria-hidden="true" />
              {g.title}
            </span>
          </h2>
          <ul className={s.refGrid}>
            {VZORY_BY_GENDER[g.gender].map((v) => {
              const pat = pct(vzorMastery(progress, 'pattern', v));
              const app = pct(vzorMastery(progress, 'apply', v));
              return (
                <li key={v}>
                  <Link
                    className={cx(c.card, s.refItem)}
                    style={{ ['--gc' as string]: GENDER_VAR[g.gender] }}
                    to={`/reference/${encodeURIComponent(v)}`}
                  >
                    <b lang="cs">{v}</b>
                    <small>{T.vzorNote[v]}</small>
                    <span className={c.bar} role="img" aria-label={`Освоено: таблица ${pat} %, слова ${app} %`}>
                      <span style={{ width: `${Math.max(pat, app)}%` }} />
                    </span>
                    <small className={s.prog}>таблица {pat} % · слова {app} %</small>
                  </Link>
                </li>
              );
            })}
          </ul>
        </section>
      ))}

      <h2 className={c.sectionTitle}>{T.cheatsheets}</h2>
      <ul className={cx(c.card, s.sheets)}>
        {CHEATSHEETS.map((x) => (
          <li key={x.id}>
            <details>
              <summary>{x.title}</summary>
              <p className={c.small}>{x.text}</p>
            </details>
          </li>
        ))}
      </ul>

      <h2 className={c.sectionTitle}>{T.chooseTitle}</h2>
      <section className={cx(c.card, c.stackSm)}>
        <ul className={s.notes}>{T.chooseTips.map((t) => <li key={t}>{t}</li>)}</ul>
        <div className={s.tableWrap}>
          <table className={s.plain}>
            <caption className={c.srOnly}>Выбор образца по роду и концовке</caption>
            <thead><tr><th scope="col">Род</th><th scope="col">Концовка</th><th scope="col">Образец</th><th scope="col">Примеры</th></tr></thead>
            <tbody>
              {T.chooseRows.map(([g, end, v, ex]) => (
                <tr key={v}>
                  <td>{g}</td>
                  <td>{end}</td>
                  <th scope="row"><Link to={`/reference/${encodeURIComponent(v)}`} lang="cs">{v}</Link></th>
                  <td lang="cs">{ex}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <h2 className={c.sectionTitle}>{T.consTitle}</h2>
      <section className={c.card}>
        <ul className={c.list}>
          {T.consonantRows.map(([name, letters, mn]) => (
            <li key={name}><b>{name}</b><span lang="cs">{letters}</span><span className={cx(c.small, c.muted)}>{mn}</span></li>
          ))}
        </ul>
      </section>

      <h2 className={c.sectionTitle}>{T.alterTitle}</h2>
      <ul className={cx(c.card, s.sheets)}>
        {T.alternations.map(([t, ex]) => (
          <li key={t}>
            <details>
              <summary>{t}</summary>
              <p className={c.small} lang="cs">{ex}</p>
            </details>
          </li>
        ))}
      </ul>
    </main>
  );
}
