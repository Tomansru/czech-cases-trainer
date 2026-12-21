/**
 * /reference/case/<n>-<name>/ — one case: questions, Russian counterpart, prepositions, endings cheat sheets and
 * the curated sentence pairs of stage 0 (CASE_PAIRS), split into «как в русском» and «не как в русском».
 */
import { Link } from 'react-router';
import type { CaseNo, CasePair } from '../../domain/types';
import { CASES, CASE_INFO } from '../../domain/cases';
import { CASE_PAIRS, sameAsRussian } from '../../domain/data/stage0';
import { CHEATSHEETS } from '../../domain/cheatsheets';
import { paths } from '../../app/routes';
import { Badge, Breadcrumbs, ButtonLink, caseColor } from '../components';
import { ru } from '../../i18n/ru';

const T = ru.reference;
const P = T.casePage;

const isRussian = (s: string) => /[а-яё]/i.test(s);

/** The Czech sentence with the slot filled by the expected form (bold). */
function CzechSentence({ pair }: { pair: CasePair }) {
  const [before, after] = pair.cs.split('{slot}');
  const form = before ? pair.form : pair.form[0].toLocaleUpperCase('cs') + pair.form.slice(1);
  return (
    <span lang="cs">
      {before}
      <b>{form}</b>
      {after}
    </span>
  );
}

/** The Russian translation; the noun is marked with **…** in the data. */
function RussianSentence({ text }: { text: string }) {
  return <>{text.split('**').map((part, i) => (i % 2 ? <b key={i}>{part}</b> : <span key={i}>{part}</span>))}</>;
}

function PairList({ pairs }: { pairs: CasePair[] }) {
  return (
    <ul className="list ref-pairs">
      {pairs.map((p) => (
        <li key={p.id}>
          <p className="ref-pair-cs">
            <CzechSentence pair={p} />
          </p>
          <p className="small">
            <RussianSentence text={p.ru} />
          </p>
          <p className="small muted ref-pair-why">
            <Badge className="badge--trigger">
              <b lang={isRussian(p.trigger) ? 'ru' : 'cs'}>{p.trigger}</b>
            </Badge>{' '}
            {p.why}
          </p>
          {p.trap && <p className="small ref-pair-trap">{p.trap}</p>}
        </li>
      ))}
    </ul>
  );
}

export function CasePage({ c }: { c: CaseNo }) {
  const info = CASE_INFO[c];
  const pairs = CASE_PAIRS.filter((p) => p.case === c);
  const same = pairs.filter((p) => sameAsRussian(p));
  const diff = pairs.filter((p) => !sameAsRussian(p));
  const sheets = CHEATSHEETS.filter((s) => s.cases.includes(c));
  const alternations = T.alternations.filter(([, , cs]) => cs.includes(c));
  const preps = T.casePreps[c];
  const note = T.caseNotes[c];

  return (
    <main className="container" id="main">
      <Breadcrumbs items={[{ label: T.title, to: paths.reference }, { label: P.crumb(c) }]} />
      <div className="page-title ref-case-title" style={caseColor(c)}>
        <h1 lang="cs">
          {c}. pád · {info.cs}
        </h1>
        <span className="muted">{P.ruName(info.ru)}</span>
      </div>

      <section className="card stack-sm" aria-labelledby="case-basics">
        <h2 id="case-basics">{P.basics}</h2>
        <dl className="ref-facts">
          <div>
            <dt>{P.questions}</dt>
            <dd lang={c === 5 ? undefined : 'cs'}>{info.questions}</dd>
          </div>
          <div>
            <dt>{P.ruCounterpart}</dt>
            <dd>{info.ru}</dd>
          </div>
        </dl>
        {note && <p className="small">{note}</p>}
      </section>

      {preps && (
        <section className="card stack-sm" aria-labelledby="case-preps">
          <h2 id="case-preps">{P.preps}</h2>
          <p lang="cs">
            <b>{preps}</b> + {c}. pád
          </p>
        </section>
      )}

      <h2 className="section-title">{P.examples}</h2>
      <p className="small muted">{P.examplesHint(diff.length, pairs.length)}</p>
      {same.length > 0 && (
        <section className="card stack-sm" aria-labelledby="case-same">
          <h3 id="case-same">{P.same}</h3>
          <PairList pairs={same} />
        </section>
      )}
      {diff.length > 0 && (
        <section className="card stack-sm" aria-labelledby="case-diff">
          <h3 id="case-diff">{P.diff}</h3>
          <PairList pairs={diff} />
        </section>
      )}

      {(sheets.length > 0 || alternations.length > 0) && (
        <>
          <h2 className="section-title">{P.endings}</h2>
          <p className="small muted">{P.endingsHint}</p>
          <ul className="card ref-sheets">
            {sheets.map((x) => (
              <li key={x.id}>
                <h3 className="ref-sheet-title">{x.title}</h3>
                <p className="small">{x.text}</p>
              </li>
            ))}
            {alternations.map(([t, ex]) => (
              <li key={t}>
                <h3 className="ref-sheet-title">{t}</h3>
                <p className="small" lang="cs">
                  {ex}
                </p>
              </li>
            ))}
          </ul>
        </>
      )}

      <div className="stack-sm ref-actions">
        <ButtonLink variant="primary" size="lg" block to={paths.setup(5, { case: c })}>
          {P.train(c)}
        </ButtonLink>
        <ButtonLink block to={paths.setup(0, { exercise: 'E0.2' })}>
          {P.trainCompare}
        </ButtonLink>
      </div>

      <nav aria-label={P.others}>
        <h2 className="section-title">{P.others}</h2>
        <ul className="chipset ref-case-nav">
          {CASES.filter((x) => x !== c).map((x) => (
            <li key={x}>
              <Link className="badge badge--case" style={caseColor(x)} to={paths.case(x)}>
                <b>{x}. pád</b> · <span lang="cs">{CASE_INFO[x].cs}</span>
              </Link>
            </li>
          ))}
        </ul>
      </nav>
    </main>
  );
}
