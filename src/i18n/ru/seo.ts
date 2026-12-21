/** Page titles and meta descriptions of every URL (src/app/routes.ts). */
import type { CaseNo, Vzor } from '../../domain/types';

const SITE = 'Чешские падежи';
const t = (s: string) => `${s} — ${SITE}`;

export const seo = {
  /** site-wide: og:site_name, the preview image text, the web app manifest (its description is home.description) */
  site: {
    name: SITE,
    /** the name under the home-screen icon (must fit in about 12 characters) */
    shortName: 'Pády',
    teaches: 'Склонение существительных в чешском языке',
    imageAlt: `${SITE}: тренажёр склонения существительных, таблица образца hrad`,
  },
  home: {
    title: `${SITE} — тренажёр склонения существительных`,
    description:
      'Тренажёр склонения чешских существительных для русскоязычных: 7 падежей, 14 образцов, предложения и интервальные повторения.',
  },
  reference: {
    title: t('Справочник по склонению существительных'),
    description:
      'Справочник по чешскому склонению: таблицы 14 образцов (vzory), 7 падежей с вопросами и сравнением с русским, твёрдые и мягкие согласные, шпаргалки по окончаниям.',
  },
  pattern: (vzor: Vzor, ruLabel: string) => ({
    title: t(`Образец ${vzor}: склонение по падежам`),
    description: `Чешский образец склонения ${vzor} (${ruLabel}): таблица всех 7 падежей в единственном и множественном числе, примечания и частые слова этого образца.`,
  }),
  case: (no: CaseNo, cs: string, ruName: string) => ({
    title: t(`${no}. pád (${cs}) — ${ruName} падеж в чешском`),
    description: `${no}. pád — ${cs}: вопросы, соответствие русскому падежу и где они расходятся, примеры чешских предложений с переводом.`,
  }),
  consonants: {
    title: t('Твёрдые, мягкие и двойственные согласные'),
    description:
      'Твёрдые, мягкие и двойственные согласные в чешском: когда пишется y, а когда i, и как конечная согласная определяет образец склонения.',
  },
  stage: (id: number, title: string) => t(`Этап ${id}. ${title}`),
  setup: (id: number) => t(`Настройка сессии · этап ${id}`),
  session: t('Упражнение'),
  summary: t('Итог сессии'),
  stats: t('Статистика'),
  settings: t('Настройки'),
  notFound: t('Страница не найдена'),
};
