/**
 * Server entry of the build-time prerender. `vite build --ssr` bundles it into .ssr/ and
 * scripts/build/prerender.mjs + check.mjs use it to write and verify the HTML files in dist/.
 */
import { StrictMode } from 'react';
import { prerender } from 'react-dom/static';
import { StaticRouter } from 'react-router';
import { AppShell } from '../app/App';
import { SITE_ROUTES } from '../app/routes';
import { ru } from '../i18n/ru';
import { checkSite, type FileExists, type ReadFile } from './check';
import { htmlFile, MANIFEST_FILE, manifestJson, notFoundHtml, pageHtml, robotsTxt, sitemapXml } from './html';

/** Markup of the app at `path`, as the browser renders it before reading localStorage (waits for lazy screens). */
async function renderPath(path: string): Promise<string> {
  const { prelude } = await prerender(
    <StrictMode>
      <StaticRouter location={path}>
        <AppShell deferStorage />
      </StaticRouter>
    </StrictMode>,
  );
  return new Response(prelude).text();
}

/** Every file to write into dist: one HTML per route, 404.html, sitemap.xml, robots.txt, manifest.webmanifest. */
export async function buildSite(template: string): Promise<{ file: string; content: string }[]> {
  const files: { file: string; content: string }[] = [];
  for (const r of SITE_ROUTES) {
    const body = r.prerender ? await renderPath(r.path) : '';
    files.push({ file: htmlFile(r.path), content: pageHtml(template, r, body) });
  }
  files.push({ file: '404.html', content: notFoundHtml(template, ru.seo.notFound, ru.seo.home.description) });
  files.push({ file: 'sitemap.xml', content: sitemapXml(SITE_ROUTES) });
  files.push({ file: 'robots.txt', content: robotsTxt() });
  files.push({ file: MANIFEST_FILE, content: manifestJson() });
  return files;
}

export const checkBuild = (read: ReadFile, exists: FileExists): string[] => checkSite(SITE_ROUTES, read, exists);
