import { describe, expect, it } from 'vitest';
import { routeFor, SITE_ROUTES } from '../app/routes';
import { htmlFile, jsonLdOf, jsonLdScript, manifestJson, notFoundHtml, pageHtml, robotsTxt, sitemapXml } from './html';

const TEMPLATE = `<!doctype html>
<html lang="ru">
  <head>
    <title>Old title</title>
    <meta name="description" content="Old description" />
  </head>
  <body>
    <div id="root"></div>
  </body>
</html>`;

describe('htmlFile', () => {
  it('maps a route path to its file in dist', () => {
    expect(htmlFile('/')).toBe('index.html');
    expect(htmlFile('/reference/hrad/')).toBe('reference/hrad/index.html');
  });
});

describe('pageHtml', () => {
  it('content page: title, description, canonical and the markup in #root', () => {
    const r = routeFor('/reference/hrad/')!;
    const html = pageHtml(TEMPLATE, r, '<main><h1>hrad</h1></main>');
    expect(html).toContain(`<title>${r.title}</title>`);
    expect(html).toContain(`<meta name="description" content="${r.description}" />`);
    expect(html).toContain('<link rel="canonical" href="https://pad.tomans.ru/reference/hrad/" />');
    expect(html).toContain('<div id="root"><main><h1>hrad</h1></main></div>');
    expect(html).not.toContain('noindex');
    expect(html).not.toContain('Old');
  });

  it('app page: the empty shell with noindex and no canonical', () => {
    const html = pageHtml(TEMPLATE, routeFor('/session/')!, '<main>ignored</main>');
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html).toContain('<div id="root"></div>');
    expect(html).not.toContain('canonical');
  });

  it('escapes the head values', () => {
    const r = { ...routeFor('/')!, title: 'A < B & "C"' };
    expect(pageHtml(TEMPLATE, r, '')).toContain('<title>A &lt; B &amp; &quot;C&quot;</title>');
  });

  it('rejects a template without the root element', () => {
    expect(() => pageHtml('<title>x</title>', routeFor('/')!, '')).toThrow();
  });

  it('404.html is noindex and keeps the root empty', () => {
    const html = notFoundHtml(TEMPLATE, 'Not found', 'Desc');
    expect(html).toContain('<meta name="robots" content="noindex" />');
    expect(html).toContain('<div id="root"></div>');
  });
});

describe('sitemap.xml and robots.txt', () => {
  it('sitemap lists the indexable routes as absolute URLs', () => {
    const xml = sitemapXml(SITE_ROUTES);
    const locs = [...xml.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]);
    expect(locs).toHaveLength(SITE_ROUTES.filter((r) => r.indexable).length);
    expect(locs).toContain('https://pad.tomans.ru/');
    expect(locs).toContain('https://pad.tomans.ru/reference/case/7-instrumental/');
    expect(locs.some((u) => u.includes('/session/'))).toBe(false);
  });

  it('robots.txt allows everything and points to the sitemap', () => {
    expect(robotsTxt()).toContain('Allow: /');
    expect(robotsTxt()).toContain('Sitemap: https://pad.tomans.ru/sitemap.xml');
  });
});

describe('social tags and JSON-LD', () => {
  it('indexable page: Open Graph, Twitter card, absolute image', () => {
    const r = routeFor('/reference/hrad/')!;
    const html = pageHtml(TEMPLATE, r, '<main></main>');
    expect(html).toContain('<meta property="og:url" content="https://pad.tomans.ru/reference/hrad/" />');
    expect(html).toContain('<meta property="og:image" content="https://pad.tomans.ru/og.png" />');
    expect(html).toContain('<meta property="og:image:width" content="1200" />');
    expect(html).toContain('<meta property="og:locale" content="ru_RU" />');
    expect(html).toContain('<meta name="twitter:card" content="summary_large_image" />');
  });

  it('app page: no social tags', () => {
    expect(pageHtml(TEMPLATE, routeFor('/stats/')!, '')).not.toMatch(/og:|twitter:|ld\+json/);
  });

  it('home: WebSite, WebApplication, LearningResource; reference pages: BreadcrumbList; others: none', () => {
    expect(jsonLdOf(routeFor('/')!).map((d) => d['@type'])).toEqual(['WebSite', 'WebApplication', 'LearningResource']);
    const [crumbs] = jsonLdOf(routeFor('/reference/case/4-akuzativ/')!);
    expect(crumbs).toMatchObject({
      '@type': 'BreadcrumbList',
      itemListElement: [
        { position: 1, name: 'Справочник', item: 'https://pad.tomans.ru/reference/' },
        { position: 2, name: '4. pád', item: 'https://pad.tomans.ru/reference/case/4-akuzativ/' },
      ],
    });
    expect(jsonLdOf(routeFor('/reference/')!)).toEqual([]);
  });

  it('every JSON-LD script parses back and cannot close the script element', () => {
    const script = jsonLdScript({ name: '</script><b>' });
    expect(script.match(/<\/script>/g)).toHaveLength(1);
    expect(JSON.parse(script.replace(/^<script[^>]*>|<\/script>$/g, ''))).toEqual({ name: '</script><b>' });
  });
});

describe('manifestJson', () => {
  it('is valid JSON with the install fields', () => {
    expect(JSON.parse(manifestJson())).toMatchObject({ lang: 'ru', start_url: '/', scope: '/', display: 'standalone' });
  });
});
