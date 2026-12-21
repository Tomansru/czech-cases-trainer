/**
 * The site's URL table — the single source for the router (App.tsx), the build-time prerender
 * (src/prerender) and sitemap.xml. Every static URL of the site is listed here with its title,
 * meta description and whether it is a content page (indexable, prerendered into HTML) or an app page
 * (empty shell with noindex; the app renders it in the browser).
 *
 * All paths end with a slash: that is the canonical form, and a static host serves `<path>/index.html` for it.
 */
import type { CaseNo, Vzor } from '../domain/types';
import { CASES, CASE_INFO, VZORY } from '../domain/cases';
import { STAGE_IDS, type StageId } from '../domain/exercises';
import { PATTERNS } from '../domain/vzory';
import { ru } from '../i18n/ru';

/** The production origin, without a trailing slash. Canonical URLs, sitemap.xml and robots.txt use it. */
export const SITE_ORIGIN = 'https://pad.tomans.ru';

/** ASCII URL slug of each pattern: /reference/<slug>/. */
export const VZOR_SLUG: Record<Vzor, string> = {
  pán: 'pan',
  muž: 'muz',
  předseda: 'predseda',
  soudce: 'soudce',
  hrad: 'hrad',
  stroj: 'stroj',
  žena: 'zena',
  růže: 'ruze',
  píseň: 'pisen',
  kost: 'kost',
  město: 'mesto',
  moře: 'more',
  kuře: 'kure',
  stavení: 'staveni',
};

/** URL slug of each case page: /reference/case/<slug>/. */
export const CASE_SLUG: Record<CaseNo, string> = {
  1: '1-nominativ',
  2: '2-genitiv',
  3: '3-dativ',
  4: '4-akuzativ',
  5: '5-vokativ',
  6: '6-lokal',
  7: '7-instrumental',
};

type Query = Record<string, string | number>;

const withQuery = (path: string, q?: Query) => {
  const s = q ? new URLSearchParams(Object.entries(q).map(([k, v]) => [k, String(v)])).toString() : '';
  return s ? `${path}?${s}` : path;
};

/** Builders of every internal URL. Links and navigate() calls use these, never hand-written paths. */
export const paths = {
  home: '/',
  reference: '/reference/',
  pattern: (v: Vzor) => `/reference/${VZOR_SLUG[v]}/`,
  case: (c: CaseNo) => `/reference/case/${CASE_SLUG[c]}/`,
  consonants: '/reference/consonants/',
  stage: (id: number) => `/stage/${id}/`,
  /** session setup, optionally prefilled: `?vzor=pán&case=4&number=pl&words=…&exercise=E2.4` (see setupModel.applyQuery) */
  setup: (id: number, q?: Query) => withQuery(`/setup/${id}/`, q),
  session: '/session/',
  summary: '/summary/',
  stats: '/stats/',
  settings: '/settings/',
  /** engine debug page, dev server only */
  debug: '/debug/',
} as const;

/** What a URL shows. */
export type Page =
  | { kind: 'home' }
  | { kind: 'reference' }
  | { kind: 'pattern'; vzor: Vzor }
  | { kind: 'case'; case: CaseNo }
  | { kind: 'consonants' }
  | { kind: 'stage'; id: StageId }
  | { kind: 'setup'; id: StageId }
  | { kind: 'session' }
  | { kind: 'summary' }
  | { kind: 'stats' }
  | { kind: 'settings' };

export interface SiteRoute {
  path: string;
  page: Page;
  /** <title> */
  title: string;
  /** <meta name="description"> */
  description: string;
  /** the label of the page in the visible breadcrumbs («Справочник → label»); only the reference sub-pages have one */
  crumb?: string;
  /** listed in sitemap.xml; otherwise the page carries `noindex` */
  indexable: boolean;
  /** the page content is rendered into the HTML at build time; otherwise the HTML is the empty app shell */
  prerender: boolean;
}

const S = ru.seo;

const content = (path: string, page: Page, m: { title: string; description: string }, crumb?: string): SiteRoute => ({
  path, page, ...m, crumb, indexable: true, prerender: true,
});
const app = (path: string, page: Page, title: string): SiteRoute => ({
  path, page, title, description: S.home.description, indexable: false, prerender: false,
});

export const SITE_ROUTES: readonly SiteRoute[] = [
  content(paths.home, { kind: 'home' }, S.home),
  content(paths.reference, { kind: 'reference' }, S.reference),
  ...VZORY.map((v) => content(paths.pattern(v), { kind: 'pattern', vzor: v }, S.pattern(v, PATTERNS[v].ruLabel), ru.reference.patternCrumb(v))),
  ...CASES.map((c) => content(paths.case(c), { kind: 'case', case: c }, S.case(c, CASE_INFO[c].cs, CASE_INFO[c].ru), ru.reference.casePage.crumb(c))),
  content(paths.consonants, { kind: 'consonants' }, S.consonants, ru.reference.consPage.crumb),
  ...STAGE_IDS.map((id) => app(paths.stage(id), { kind: 'stage', id }, S.stage(id, ru.stages[id].title))),
  ...STAGE_IDS.map((id) => app(paths.setup(id), { kind: 'setup', id }, S.setup(id))),
  app(paths.session, { kind: 'session' }, S.session),
  app(paths.summary, { kind: 'summary' }, S.summary),
  app(paths.stats, { kind: 'stats' }, S.stats),
  app(paths.settings, { kind: 'settings' }, S.settings),
];

/** `/reference/hrad` and `/reference/hrad/` are the same page. */
const normalize = (pathname: string) => (pathname.endsWith('/') ? pathname : `${pathname}/`);

const BY_PATH = new Map(SITE_ROUTES.map((r) => [r.path, r]));

/** The route of a location pathname (query/hash not included), or undefined for an unknown URL. */
export function routeFor(pathname: string): SiteRoute | undefined {
  return BY_PATH.get(normalize(pathname));
}

/** Absolute canonical URL of a route path. */
export const canonicalUrl = (path: string): string => `${SITE_ORIGIN}${path}`;
