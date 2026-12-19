import { useMemo, useState, type FormEvent } from 'react';
import { Link } from 'react-router';
import type { Noun } from '../../domain/types';
import { searchNouns } from '../../domain/screenModels';
import { useDictionary } from '../../app/useData';
import c from '../screens/common.module.css';
import { GenderBadge, cx } from '../screens/common';
import { PatternTable } from './PatternTable';
import { ru } from '../../i18n/ru';
import s from './reference.module.css';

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
    <section className={c.stackSm} aria-label={T.searchLabel}>
      <form className={s.search} role="search" onSubmit={submit}>
        <label className={c.srOnly} htmlFor="ref-q">{T.searchLabel}</label>
        <input
          id="ref-q"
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
        <button type="submit" className={c.btn}>{T.searchBtn}</button>
      </form>

      {!query && <p className={cx(c.small, c.muted)}>{T.searchHint}</p>}
      {query && dict.status === 'loading' && <p className={cx(c.small, c.muted)} role="status">{T.searchLoading}</p>}
      {query && dict.status === 'error' && (
        <p className={c.small} role="alert">
          {T.searchError}{' '}
          <button type="button" className={c.btn} onClick={dict.retry}>{T.retry}</button>
        </p>
      )}
      {query && dict.status === 'ready' && results.length === 0 && (
        <p className={cx(c.small, c.muted)} role="status">{T.searchEmpty}</p>
      )}

      {results.length > 1 && (
        <ul className={s.results} aria-label="Найденные слова">
          {results.map((n) => (
            <li key={n.id}>
              <button
                type="button"
                className={s.resultBtn}
                aria-pressed={n.id === selected?.id}
                onClick={() => setPicked(n.id)}
              >
                <b lang="cs">{n.lemma}</b>
                <span className={c.muted}>{n.ru}</span>
              </button>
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
    <div className={cx(c.card, c.stackSm)} aria-live="polite">
      <div className={c.row}>
        <b lang="cs" className={s.wordLemma}>{noun.lemma}</b>
        <span className={c.muted}>{noun.ru}</span>
      </div>
      <div className={c.row}>
        <GenderBadge gender={noun.gender} />
        <Link className={cx(c.badge, c.badgeVzor)} to={`/reference/${encodeURIComponent(noun.vzor)}`}>
          образец <b lang="cs">{noun.vzor}</b>
        </Link>
        {noun.irregular && <span className={cx(c.badge, c.badgeWarn)}>исключение</span>}
        {noun.only && <span className={c.badge}>{noun.only === 'sg' ? 'только ед. ч.' : 'только мн. ч.'}</span>}
      </div>
      {noun.note && <p className={cx(c.small, c.muted)}>{noun.note}</p>}
      <PatternTable key={noun.id} forms={noun.forms} vzor={noun.vzor} lemma={noun.lemma} compact />
      <p className={cx(c.small, c.muted)}>Окончания выделены цветом; несколько вариантов в клетке — допустимы оба.</p>
    </div>
  );
}
