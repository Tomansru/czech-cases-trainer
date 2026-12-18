import { useDictionary, useTemplates } from '../../app/useData';
import c from '../screens/common.module.css';
import { cx } from '../screens/common';
import { ABOUT_SOURCES, SE } from './texts';
import s from './settings.module.css';

const fmt = (n: number) => n.toLocaleString('ru-RU');

export function AboutData() {
  const dict = useDictionary();
  const tpl = useTemplates();
  const sample = (src?: string) => !!src && src.includes('sample');
  return (
    <>
      <h2 className={c.sectionTitle}>{SE.about}</h2>
      <section className={cx(c.card, c.stackSm)} aria-label={SE.about}>
        <dl className={s.facts}>
          <div>
            <dt>Слов в словаре</dt>
            <dd>{dict.status === 'ready' ? fmt(dict.data.nouns.length) : dict.status === 'loading' ? '…' : 'не загружено'}</dd>
          </div>
          <div>
            <dt>Шаблонов предложений</dt>
            <dd>{tpl.status === 'ready' ? fmt(tpl.data.templates.length) : tpl.status === 'loading' ? '…' : 'не загружено'}</dd>
          </div>
        </dl>
        {(dict.status === 'ready' && sample(dict.data.source)) || (tpl.status === 'ready' && sample(tpl.data.source)) ? (
          <p className={cx(c.small, s.err)}>Загружены демонстрационные данные: основной файл словаря или шаблонов недоступен.</p>
        ) : null}
        <h3 className={c.h3}>{SE.licenseTitle}</h3>
        <ul className={s.sources}>
          {ABOUT_SOURCES.map((x) => (
            <li key={x.href}>
              <a href={x.href} target="_blank" rel="noopener noreferrer" className={c.link}>{x.name}</a>
              <span className={cx(c.small, c.muted)}> — {x.what}. Лицензия: {x.license}.</span>
            </li>
          ))}
        </ul>
        <p className={cx(c.small, c.muted)}>
          Словарь с формами — производная работа от Викисловаря и распространяется на условиях{' '}
          <a href="https://creativecommons.org/licenses/by-sa/4.0/deed.ru" target="_blank" rel="noopener noreferrer" className={c.link}>CC BY-SA 4.0</a>{' '}
          (авторы: участники Викисловаря; выгрузка kaikki.org / Wiktextract). Шаблоны предложений написаны вручную.
        </p>
      </section>
    </>
  );
}
