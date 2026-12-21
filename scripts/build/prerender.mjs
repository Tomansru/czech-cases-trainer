// Build step 3 (npm run build): write the prerendered HTML of every URL, 404.html, sitemap.xml and robots.txt
// into dist/, using the server bundle from step 2 (vite build --ssr → .ssr/). See src/prerender/.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '..', '..');
const dist = join(root, 'dist');
const { buildSite } = await import(pathToFileURL(join(root, '.ssr', 'entry-server.js')).href);

// the client build's index.html is the template of every page (read it before index.html is overwritten)
const template = readFileSync(join(dist, 'index.html'), 'utf8');
const files = await buildSite(template);
for (const { file, content } of files) {
  const out = join(dist, file);
  mkdirSync(dirname(out), { recursive: true });
  writeFileSync(out, content);
}
console.log(`prerender: ${files.length} files written to dist/`);
