/**
 * Build-time HTML of every URL (see src/app/routes.ts): the built index.html is the template; each page gets
 * its own <title>, description and either a canonical link (content page, with the prerendered markup in #root)
 * or `noindex` (app page: the empty shell that the app renders in the browser).
 */
import { canonicalUrl, paths, SITE_ORIGIN, type SiteRoute } from '../app/routes';
import { ru } from '../i18n/ru';

const ROOT = '<div id="root"></div>';
const NOINDEX = '<meta name="robots" content="noindex" />';

/** Preview image (public/og.png, source scripts/build/assets/og.svg) and the icons (public/). */
export const OG_IMAGE = { path: '/og.png', width: 1200, height: 630 } as const;
export const MANIFEST_FILE = 'manifest.webmanifest';
const MANIFEST_ICONS = [
  { src: '/icon-192.png', sizes: '192x192', type: 'image/png', purpose: 'any maskable' },
  { src: '/icon-512.png', sizes: '512x512', type: 'image/png', purpose: 'any maskable' },
] as const;
/** theme_color / background_color of the manifest: --primary and --bg of the light theme (src/ui/styles/tokens.css) */
const THEME_COLOR = '#3346c4';
const BACKGROUND_COLOR = '#f6f5f1';

const escapeHtml = (s: string) =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

/** File of a route path inside dist: `/` → `index.html`, `/reference/hrad/` → `reference/hrad/index.html`. */
export const htmlFile = (path: string): string => `${path.slice(1)}index.html`;

function withHead(template: string, head: { title: string; description: string; extra: string }): string {
  if (!template.includes(ROOT)) throw new Error(`template has no ${ROOT}`);
  const title = /<title>[^<]*<\/title>/;
  const description = /<meta name="description" content="[^"]*"\s*\/?>/;
  if (!title.test(template) || !description.test(template)) throw new Error('template has no <title> or description');
  return template
    .replace(title, `<title>${escapeHtml(head.title)}</title>`)
    .replace(
      description,
      () => `<meta name="description" content="${escapeHtml(head.description)}" />\n    ${head.extra}`,
    );
}

/** Open Graph and Twitter Card tags of an indexable page. */
function socialTags(route: SiteRoute): string {
  const S = ru.seo.site;
  const meta = (attr: 'property' | 'name', key: string, value: string | number) =>
    `<meta ${attr}="${key}" content="${escapeHtml(String(value))}" />`;
  return [
    meta('property', 'og:type', 'website'),
    meta('property', 'og:site_name', S.name),
    meta('property', 'og:locale', 'ru_RU'),
    meta('property', 'og:title', route.title),
    meta('property', 'og:description', route.description),
    meta('property', 'og:url', canonicalUrl(route.path)),
    meta('property', 'og:image', canonicalUrl(OG_IMAGE.path)),
    meta('property', 'og:image:width', OG_IMAGE.width),
    meta('property', 'og:image:height', OG_IMAGE.height),
    meta('property', 'og:image:alt', S.imageAlt),
    meta('name', 'twitter:card', 'summary_large_image'),
  ].join('\n    ');
}

type JsonLd = Record<string, unknown>;

/** Structured data of a page, built from the route table: the home page describes the site, reference pages their breadcrumbs. */
export function jsonLdOf(route: SiteRoute): JsonLd[] {
  const S = ru.seo.site;
  if (route.page.kind === 'home') {
    const url = canonicalUrl(paths.home);
    return [
      { '@context': 'https://schema.org', '@type': 'WebSite', name: S.name, url, inLanguage: 'ru' },
      {
        '@context': 'https://schema.org',
        '@type': 'WebApplication',
        name: S.name,
        url,
        description: route.description,
        applicationCategory: 'EducationalApplication',
        operatingSystem: 'Any',
        inLanguage: 'ru',
        isAccessibleForFree: true,
        offers: { '@type': 'Offer', price: '0', priceCurrency: 'CZK' },
      },
      {
        '@context': 'https://schema.org',
        '@type': 'LearningResource',
        name: S.name,
        url,
        description: route.description,
        teaches: ru.seo.site.teaches,
        inLanguage: 'ru',
        about: { '@type': 'Language', name: 'Czech', alternateName: 'cs' },
      },
    ];
  }
  if (route.crumb) {
    const crumbs = [
      { name: ru.reference.title, url: canonicalUrl(paths.reference) },
      { name: route.crumb, url: canonicalUrl(route.path) },
    ];
    return [
      {
        '@context': 'https://schema.org',
        '@type': 'BreadcrumbList',
        itemListElement: crumbs.map((c, i) => ({ '@type': 'ListItem', position: i + 1, name: c.name, item: c.url })),
      },
    ];
  }
  return [];
}

/** JSON for a <script type="application/ld+json">: `<` is escaped so that no text can close the script element. */
export const jsonLdScript = (data: JsonLd): string =>
  `<script type="application/ld+json">${JSON.stringify(data).replace(/</g, '\\u003c')}</script>`;

/** The HTML file of a route; `body` = prerendered markup of a content page (ignored for app pages). */
export function pageHtml(template: string, route: SiteRoute, body: string): string {
  const extra = route.indexable
    ? [
        `<link rel="canonical" href="${canonicalUrl(route.path)}" />`,
        socialTags(route),
        ...jsonLdOf(route).map(jsonLdScript),
      ].join('\n    ')
    : NOINDEX;
  const html = withHead(template, { title: route.title, description: route.description, extra });
  return route.prerender ? html.replace(ROOT, `<div id="root">${body}</div>`) : html;
}

/** 404.html: the empty shell (the app shows its «not found» screen for the requested URL), noindex. */
export function notFoundHtml(template: string, title: string, description: string): string {
  return withHead(template, { title, description, extra: NOINDEX });
}

export function sitemapXml(routes: readonly SiteRoute[]): string {
  const urls = routes
    .filter((r) => r.indexable)
    .map((r) => `  <url><loc>${canonicalUrl(r.path)}</loc></url>`)
    .join('\n');
  return `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urls}\n</urlset>\n`;
}

export function robotsTxt(): string {
  return `User-agent: *\nAllow: /\n\nSitemap: ${SITE_ORIGIN}/sitemap.xml\n`;
}

/** manifest.webmanifest: installable-site metadata (no service worker). */
export function manifestJson(): string {
  const manifest = {
    name: ru.seo.site.name,
    short_name: ru.seo.site.shortName,
    description: ru.seo.home.description,
    lang: 'ru',
    start_url: '/',
    scope: '/',
    display: 'standalone',
    theme_color: THEME_COLOR,
    background_color: BACKGROUND_COLOR,
    icons: MANIFEST_ICONS,
  };
  return `${JSON.stringify(manifest, null, 2)}\n`;
}
