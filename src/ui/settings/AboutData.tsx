import { useDictionary, useTemplates } from '../../app/useData';
import { ru } from '../../i18n/ru';

const SE = ru.settings;

const fmt = (n: number) => n.toLocaleString('ru-RU');

export function AboutData() {
  const dict = useDictionary();
  const tpl = useTemplates();
  const words = dict.status === 'ready' ? fmt(dict.data.nouns.length) : dict.status === 'loading' ? '…' : SE.notLoaded;
  const templates = tpl.status === 'ready' ? fmt(tpl.data.templates.length) : tpl.status === 'loading' ? '…' : SE.notLoaded;
  return (
    <>
      <h2 className="section-title" id="about-h">{SE.about}</h2>
      <section className="card stack-sm" aria-labelledby="about-h">
        <dl className="settings-facts">
          <div>
            <dt>{SE.dictWords}</dt>
            <dd>{words}</dd>
          </div>
          <div>
            <dt>{SE.templates}</dt>
            <dd>{templates}</dd>
          </div>
        </dl>
        <h3>{SE.licenseTitle}</h3>
        <ul className="settings-sources">
          {SE.aboutSources.map((x) => (
            <li key={x.href}>
              <a href={x.href} target="_blank" rel="noopener noreferrer">
                {x.name}
              </a>
              <span className="small muted">
                {' '}
                — {x.what}. {SE.sourceLicense(x.license)}
              </span>
            </li>
          ))}
        </ul>
        <p className="small muted">
          {SE.dictLicense[0]}{' '}
          <a href={SE.dictLicenseLink.href} target="_blank" rel="noopener noreferrer">
            {SE.dictLicenseLink.name}
          </a>{' '}
          {SE.dictLicense[1]}
        </p>
      </section>
    </>
  );
}
