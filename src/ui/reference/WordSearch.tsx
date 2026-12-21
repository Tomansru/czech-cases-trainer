import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import type { Noun } from '../../domain/types';
import { searchNouns } from '../../domain/screenModels';
import { useDictionary } from '../../app/useData';
import { Badge, Button, Chip, GenderBadge, VzorTable } from '../components';
import { ru } from '../../i18n/ru';
import { paths } from '../../app/routes';

const T = ru.reference;

export function WordSearch() {
  const dict = useDictionary();
  const [text, setText] = useState('');
  const [query, setQuery] = useState('');
  const [picked, setPicked] = useState<string | null>(null);

  const results = useMemo(
    () => (dict.status === 'ready' && query ? searchNouns(dict.data, query, 10) : []),
    [dict, query],
  );
  const selected: Noun | undefined = results.find((n) => n.id === picked) ?? results[0];

  const submit = (e: FormEvent) => {
    e.preventDefault();
    setQuery(text);
    setPicked(null);
  };

  return (
    <section className="stack-sm" aria-label={T.searchLabel}>
      <form className="ref-search" role="search" onSubmit={submit}>
        <label className="sr-only" htmlFor="ref-q">
          {T.searchLabel}
        </label>
        <input
          id="ref-q"
          className="input"
          type="search"
          value={text}
          onChange={(e) => {
            setText(e.target.value);
            setQuery(e.target.value);
            setPicked(null);
          }}
          placeholder={T.searchPlaceholder}
          autoComplete="off"
          autoCapitalize="none"
          autoCorrect="off"
          spellCheck={false}
          enterKeyHint="search"
        />
        <Button type="submit" icon="search">
          {T.searchBtn}
        </Button>
      </form>

      {!query && <p className="small muted">{T.searchHint}</p>}
      {query && dict.status === 'loading' && (
        <p className="small muted" role="status">
          {ru.loadingDict}
        </p>
      )}
      {query && dict.status === 'error' && (
        <p className="small row" role="alert">
          {T.searchError}
          <Button onClick={dict.retry}>{ru.retry}</Button>
        </p>
      )}
      {query && dict.status === 'ready' && results.length === 0 && (
        <p className="small muted" role="status">
          {T.searchEmpty}
        </p>
      )}

      {results.length > 1 && (
        <ul className="chipset ref-results" aria-label={T.results}>
          {results.map((n) => (
            <li key={n.id}>
              <Chip pressed={n.id === selected?.id} onToggle={() => setPicked(n.id)}>
                <b lang="cs">{n.lemma}</b>
                <span className="muted">{n.ru}</span>
              </Chip>
            </li>
          ))}
        </ul>
      )}

      {selected && <WordCard noun={selected} />}
    </section>
  );
}

function WordCard({ noun }: { noun: Noun }) {
  return (
    <div className="card stack-sm" aria-live="polite">
      <div className="row">
        <b lang="cs" className="ref-lemma">
          {noun.lemma}
        </b>
        <span className="muted">{noun.ru}</span>
      </div>
      <div className="row">
        <GenderBadge gender={noun.gender} />
        <Link className="badge badge--vzor" to={paths.pattern(noun.vzor)}>
          {T.vzorLink} <b lang="cs">{noun.vzor}</b>
        </Link>
        {noun.irregular && <Badge tone="exc">{T.irregular}</Badge>}
        {noun.only && <Badge>{T.only[noun.only]}</Badge>}
      </div>
      {noun.note && <p className="small muted">{noun.note}</p>}
      <VzorTable vzor={noun.vzor} noun={noun} compact className="ref-ptable" />
      <p className="small muted">{T.wordHint}</p>
    </div>
  );
}
