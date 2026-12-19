/** /reference and /reference/:vzor (SPEC §12, §4). */
import { Link, useParams } from 'react-router';
import { isVzor } from '../../domain/cases';
import { PatternPage } from '../reference/PatternPage';
import { ReferenceIndex } from '../reference/ReferenceIndex';
import { ru } from '../../i18n/ru';
import '../reference/reference.css';

const T = ru.reference;

export default function ReferenceScreen() {
  const { vzor } = useParams();
  if (vzor === undefined) return <ReferenceIndex />;
  if (isVzor(vzor)) return <PatternPage vzor={vzor} />;
  return (
    <main className="container" id="main">
      <div className="page-title">
        <h1>{T.notFound}</h1>
      </div>
      <Link to="/reference" className="back-link">
        {T.back}
      </Link>
    </main>
  );
}
