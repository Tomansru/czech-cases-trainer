import { describe, expect, it } from 'vitest';
import { CASES, VZORY } from '../domain/cases';
import { STAGE_IDS } from '../domain/exercises';
import { applyQuery, loadForm } from '../ui/setup/setupModel';
import { CASE_SLUG, canonicalUrl, paths, routeFor, SITE_ORIGIN, SITE_ROUTES, VZOR_SLUG } from './routes';

describe('URL slugs', () => {
  it('are lowercase ASCII and unique', () => {
    const slugs = [...Object.values(VZOR_SLUG), ...Object.values(CASE_SLUG)];
    for (const s of slugs) expect(s).toMatch(/^[a-z0-9-]+$/);
    expect(new Set(Object.values(VZOR_SLUG)).size).toBe(VZORY.length);
    expect(new Set(Object.values(CASE_SLUG)).size).toBe(CASES.length);
  });

  it('pattern slugs are the pattern names without diacritics', () => {
    for (const v of VZORY) expect(VZOR_SLUG[v]).toBe(v.normalize('NFD').replace(/\p{M}/gu, ''));
  });

  it('do not collide with the fixed reference paths', () => {
    expect(Object.values(VZOR_SLUG)).not.toContain('case');
    expect(Object.values(VZOR_SLUG)).not.toContain('consonants');
  });
});

describe('route table', () => {
  it('has unique paths ending with a slash', () => {
    const ps = SITE_ROUTES.map((r) => r.path);
    expect(new Set(ps).size).toBe(ps.length);
    for (const p of ps) expect(p).toMatch(/^\/([a-z0-9-]+\/)*$/);
  });

  it('lists every content page: home, overview, 14 patterns, 7 cases, consonants', () => {
    const content = SITE_ROUTES.filter((r) => r.indexable).map((r) => r.path);
    expect(content).toEqual([
      '/',
      '/reference/',
      ...VZORY.map((v) => `/reference/${VZOR_SLUG[v]}/`),
      ...CASES.map((c) => `/reference/case/${CASE_SLUG[c]}/`),
      '/reference/consonants/',
    ]);
  });

  it('lists every app page as noindex without prerendered content', () => {
    const app = SITE_ROUTES.filter((r) => !r.indexable);
    expect(app.map((r) => r.path)).toEqual([
      ...STAGE_IDS.map((id) => `/stage/${id}/`),
      ...STAGE_IDS.map((id) => `/setup/${id}/`),
      '/session/',
      '/summary/',
      '/stats/',
      '/settings/',
    ]);
    for (const r of app) expect(r.prerender).toBe(false);
  });

  it('indexable pages are exactly the prerendered ones and have their own title and description', () => {
    for (const r of SITE_ROUTES) expect(r.prerender).toBe(r.indexable);
    const content = SITE_ROUTES.filter((r) => r.indexable);
    expect(new Set(content.map((r) => r.title)).size).toBe(content.length);
    expect(new Set(content.map((r) => r.description)).size).toBe(content.length);
  });

  it('routeFor accepts the path with or without the trailing slash', () => {
    expect(routeFor('/reference/hrad/')?.page).toEqual({ kind: 'pattern', vzor: 'hrad' });
    expect(routeFor('/reference/zena')?.page).toEqual({ kind: 'pattern', vzor: 'žena' });
    expect(routeFor('/reference/case/6-lokal/')?.page).toEqual({ kind: 'case', case: 6 });
    expect(routeFor('/')?.page).toEqual({ kind: 'home' });
    expect(routeFor('/stage/3')?.page).toEqual({ kind: 'stage', id: 3 });
    expect(routeFor('/reference/žena/')).toBeUndefined();
    expect(routeFor('/stage/7/')).toBeUndefined();
  });

  it('canonical URLs are absolute on the site origin', () => {
    expect(canonicalUrl(paths.pattern('píseň'))).toBe(`${SITE_ORIGIN}/reference/pisen/`);
    expect(SITE_ORIGIN).not.toMatch(/\/$/);
  });
});

describe('paths.setup', () => {
  it('builds the query that the setup screen reads back', () => {
    const url = paths.setup(2, { vzor: 'píseň', case: 4, number: 'pl' });
    expect(url).toBe('/setup/2/?vzor=p%C3%ADse%C5%88&case=4&number=pl');
    const form = applyQuery(2, loadForm(2), new URLSearchParams(url.split('?')[1]));
    expect(form.vzory).toEqual(['píseň']);
    expect(form.cases).toEqual([4]);
    expect(form.number).toBe('pl');
  });

  it('has no query when none is given', () => {
    expect(paths.setup(5)).toBe('/setup/5/');
    expect(paths.setup(5, {})).toBe('/setup/5/');
  });
});
