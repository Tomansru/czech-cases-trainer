/** /reference and /reference/:vzor (SPEC §12, §4). */
import { Link, useParams } from 'react-router';
import { isVzor } from '../../domain/cases';
import c from './common.module.css';
import { PatternPage } from '../reference/PatternPage';
import { ReferenceIndex } from '../reference/ReferenceIndex';
import { ru } from '../../i18n/ru';

const T = ru.reference;

export default function ReferenceScreen() {
  const { vzor } = useParams();
  if (vzor === undefined) return <ReferenceIndex />;
  if (isVzor(vzor)) return <PatternPage vzor={vzor} />;
  return (
    <main className={c.container} id="main">
      <div className={c.pageTitle}><h1>{T.notFound}</h1></div>
      <Link to="/reference" className={c.link}>{T.back}</Link>
    </main>
  );
}
