import { describe, expect, it } from 'vitest';
import { SITE_ROUTES } from '../app/routes';
import { PATTERNS } from '../domain/vzory';
import { checkSite } from './check';
import { htmlFile, MANIFEST_FILE, manifestJson, notFoundHtml, pageHtml, robotsTxt, sitemapXml } from './html';

const TEMPLATE = '<html><head><title>t</title><meta name="description" content="d" /></head><body><div id="root"></div></body></html>';

/** A dist/ that passes: every route, 404.html, sitemap, robots. */
function goodDist(): Map<string, string> {
  const files = new Map<string, string>();
  for (const r of SITE_ROUTES) {
    const forms = r.page.kind === 'pattern' ? [...PATTERNS[r.page.vzor].forms.sg, ...PATTERNS[r.page.vzor].forms.pl].flat() : [];
    const body = `<main><h1>Title</h1><table>${forms.map((f) => `<td>${f.slice(0, 2)}<!-- --><b>${f.slice(2)}</b></td>`).join('')}</table></main>`;
    files.set(htmlFile(r.path), pageHtml(TEMPLATE, r, body));
  }
  files.set('404.html', notFoundHtml(TEMPLATE, 'nf', 'd'));
  files.set('sitemap.xml', sitemapXml(SITE_ROUTES));
  files.set('robots.txt', robotsTxt());
  files.set(MANIFEST_FILE, manifestJson());
  for (const f of ['og.png', 'favicon.svg', 'apple-touch-icon.png', 'icon-192.png', 'icon-512.png']) files.set(f, 'binary');
  return files;
}

const check = (files: Map<string, string>) => checkSite(SITE_ROUTES, (f) => files.get(f) ?? null, (f) => files.has(f));

describe('checkSite', () => {
  it('passes a complete build', () => {
    expect(check(goodDist())).toEqual([]);
  });

  it('reports a missing page', () => {
    const files = goodDist();
    files.delete('reference/case/3-dativ/index.html');
    expect(check(files)).toEqual(['/reference/case/3-dativ/: no reference/case/3-dativ/index.html']);
  });

  it('reports a content page without its h1 or canonical', () => {
    const files = goodDist();
    files.set('reference/index.html', files.get('reference/index.html')!.replace('<h1>Title</h1>', '<h2>Title</h2>'));
    files.set('index.html', files.get('index.html')!.replace(/<link rel="canonical"[^>]*>/, ''));
    expect(check(files)).toEqual(['/: no canonical link', '/reference/: 0 <h1> in the content (must be 1)']);
  });

  it('reports a pattern page whose table lacks a form', () => {
    const files = goodDist();
    files.set('reference/hrad/index.html', files.get('reference/hrad/index.html')!.replace(/<table>.*<\/table>/, '<table></table>'));
    expect(check(files)[0]).toMatch(/^\/reference\/hrad\/: the table lacks forms hrad, hradu/);
  });

  it('reports an app page without noindex', () => {
    const files = goodDist();
    files.set('stats/index.html', TEMPLATE);
    expect(check(files)).toEqual(['/stats/: app page without noindex']);
  });

  it('reports a sitemap that differs from the indexable routes', () => {
    const files = goodDist();
    files.set('sitemap.xml', files.get('sitemap.xml')!.replace('<url><loc>https://pad.tomans.ru/reference/kost/</loc></url>', '<url><loc>https://pad.tomans.ru/stats/</loc></url>'));
    expect(check(files)).toEqual([
      'sitemap.xml differs from the indexable routes: extra [https://pad.tomans.ru/stats/], missing [https://pad.tomans.ru/reference/kost/]',
    ]);
  });

  it('reports missing or inconsistent social tags', () => {
    const files = goodDist();
    files.set('index.html', files.get('index.html')!.replace(/<meta property="og:image" [^>]*>/, ''));
    files.set('reference/hrad/index.html', files.get('reference/hrad/index.html')!.replace(/(<meta property="og:url" content=")[^"]*/, '$1https://example.com/'));
    expect(check(files)).toEqual([
      '/: no og:image',
      '/: og:image is not https://pad.tomans.ru/og.png',
      '/reference/hrad/: og:url is https://example.com/, not the canonical URL',
    ]);
  });

  it('reports broken JSON-LD', () => {
    const files = goodDist();
    files.set('reference/hrad/index.html', files.get('reference/hrad/index.html')!.replace(/(<script type="application\/ld\+json">)\{/, '$1{{'));
    expect(check(files)).toEqual(['/reference/hrad/: JSON-LD does not parse']);
  });

  it('reports a missing preview image, icon or manifest', () => {
    const files = goodDist();
    files.delete('og.png');
    files.delete('icon-512.png');
    expect(check(files)).toEqual(['no og.png', 'manifest.webmanifest: icon /icon-512.png is not in dist']);
    files.delete(MANIFEST_FILE);
    expect(check(files)).toContain('no manifest.webmanifest');
  });
});
