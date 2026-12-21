/**
 * Build check (the last step of `npm run build`): the built site has an HTML file for every URL of the route table,
 * content pages carry their content and head tags, app pages are noindex, sitemap.xml lists exactly the indexable URLs.
 * Social tags, JSON-LD, preview image, icons and the manifest are checked too. Returns the list of problems (empty = ok).
 */
import { canonicalUrl, type SiteRoute } from '../app/routes';
import { PATTERNS } from '../domain/vzory';
import { htmlFile, jsonLdOf, MANIFEST_FILE, OG_IMAGE } from './html';

/** reads a file of dist by its relative path; null if it does not exist */
export type ReadFile = (file: string) => string | null;
/** whether a file of dist exists (images are not read as text) */
export type FileExists = (file: string) => boolean;

/** Visible text of an HTML fragment (tags and React's text separators removed). */
const textOf = (html: string) => html.replace(/<!--.*?-->/gs, '').replace(/<[^>]+>/g, '');

const rootOf = (html: string) => {
  const i = html.indexOf('<div id="root">');
  const j = html.lastIndexOf('</div>');
  return i < 0 || j < i ? '' : html.slice(i + '<div id="root">'.length, j);
};

const NOINDEX = /<meta name="robots" content="noindex"/;

const unescape = (s: string) => s.replace(/&quot;/g, '"').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&amp;/g, '&');
const metaContent = (html: string, attr: 'property' | 'name', key: string) =>
  html.match(new RegExp(`<meta ${attr}="${key}" content="([^"]*)"`))?.[1];

/** Open Graph tags and JSON-LD of an indexable page. */
function checkSocial(r: SiteRoute, html: string): string[] {
  const errors: string[] = [];
  for (const key of ['og:title', 'og:description', 'og:image']) {
    if (!metaContent(html, 'property', key)?.trim()) errors.push(`${r.path}: no ${key}`);
  }
  const url = metaContent(html, 'property', 'og:url');
  if (url !== canonicalUrl(r.path)) errors.push(`${r.path}: og:url is ${url ?? 'missing'}, not the canonical URL`);
  if (metaContent(html, 'property', 'og:image') !== canonicalUrl(OG_IMAGE.path)) errors.push(`${r.path}: og:image is not ${canonicalUrl(OG_IMAGE.path)}`);
  if (metaContent(html, 'name', 'twitter:card') !== 'summary_large_image') errors.push(`${r.path}: no twitter:card summary_large_image`);
  if (unescape(metaContent(html, 'property', 'og:title') ?? '') !== r.title) errors.push(`${r.path}: og:title differs from the page title`);

  const blocks = [...html.matchAll(/<script type="application\/ld\+json">(.*?)<\/script>/gs)].map((m) => m[1]);
  const expected = jsonLdOf(r);
  if (blocks.length !== expected.length) errors.push(`${r.path}: ${blocks.length} JSON-LD block(s), expected ${expected.length}`);
  for (const b of blocks) {
    try {
      JSON.parse(b);
    } catch {
      errors.push(`${r.path}: JSON-LD does not parse`);
    }
  }
  return errors;
}

function checkContent(r: SiteRoute, html: string): string[] {
  const errors: string[] = [];
  const root = rootOf(html);
  const h1 = root.match(/<h1[\s>]/g)?.length ?? 0;
  if (h1 !== 1) errors.push(`${r.path}: ${h1} <h1> in the content (must be 1)`);
  if (!html.includes(`<link rel="canonical" href="${canonicalUrl(r.path)}"`)) errors.push(`${r.path}: no canonical link`);
  const desc = html.match(/<meta name="description" content="([^"]*)"/);
  if (!desc || !desc[1].trim()) errors.push(`${r.path}: no meta description`);
  if (NOINDEX.test(html)) errors.push(`${r.path}: content page is noindex`);
  errors.push(...checkSocial(r, html));
  if (r.page.kind === 'pattern') {
    const text = textOf(root);
    const forms = PATTERNS[r.page.vzor].forms;
    const missing = [...forms.sg, ...forms.pl].flat().filter((f) => !text.includes(f));
    if (missing.length) errors.push(`${r.path}: the table lacks forms ${missing.join(', ')}`);
  }
  return errors;
}

export function checkSite(routes: readonly SiteRoute[], read: ReadFile, exists: FileExists): string[] {
  const errors: string[] = [];
  for (const r of routes) {
    const html = read(htmlFile(r.path));
    if (html === null) {
      errors.push(`${r.path}: no ${htmlFile(r.path)}`);
      continue;
    }
    if (r.prerender) errors.push(...checkContent(r, html));
    else {
      if (!NOINDEX.test(html)) errors.push(`${r.path}: app page without noindex`);
      if (rootOf(html).trim()) errors.push(`${r.path}: app page is not the empty shell`);
    }
  }

  const notFound = read('404.html');
  if (notFound === null) errors.push('no 404.html');
  else if (!NOINDEX.test(notFound)) errors.push('404.html without noindex');

  const sitemap = read('sitemap.xml');
  if (sitemap === null) errors.push('no sitemap.xml');
  else {
    const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => m[1]).sort();
    const expected = routes.filter((r) => r.indexable).map((r) => canonicalUrl(r.path)).sort();
    if (listed.join('\n') !== expected.join('\n')) {
      const extra = listed.filter((u) => !expected.includes(u));
      const absent = expected.filter((u) => !listed.includes(u));
      errors.push(`sitemap.xml differs from the indexable routes: extra [${extra.join(', ')}], missing [${absent.join(', ')}]`);
    }
  }

  const robots = read('robots.txt');
  if (robots === null || !/^Sitemap: \S+\/sitemap\.xml$/m.test(robots)) errors.push('robots.txt missing or without a Sitemap line');

  for (const file of [OG_IMAGE.path, '/favicon.svg', '/apple-touch-icon.png']) {
    if (!exists(file.slice(1))) errors.push(`no ${file.slice(1)}`);
  }
  errors.push(...checkManifest(read, exists));
  return errors;
}

/** manifest.webmanifest parses, and every icon it lists exists in dist. */
function checkManifest(read: ReadFile, exists: FileExists): string[] {
  const raw = read(MANIFEST_FILE);
  if (raw === null) return [`no ${MANIFEST_FILE}`];
  let manifest: { name?: unknown; start_url?: unknown; icons?: unknown };
  try {
    manifest = JSON.parse(raw);
  } catch {
    return [`${MANIFEST_FILE} does not parse`];
  }
  const errors: string[] = [];
  if (!manifest.name || !manifest.start_url) errors.push(`${MANIFEST_FILE} lacks name or start_url`);
  const icons = Array.isArray(manifest.icons) ? (manifest.icons as { src?: string }[]) : [];
  if (!icons.length) errors.push(`${MANIFEST_FILE} has no icons`);
  for (const i of icons) if (!i.src || !exists(i.src.replace(/^\//, ''))) errors.push(`${MANIFEST_FILE}: icon ${i.src} is not in dist`);
  return errors;
}
