// Build step 4 (npm run build): fail the build if dist/ does not match the route table. See src/prerender/check.ts.
import { existsSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';

const root = join(import.meta.dirname, '..', '..');
const dist = join(root, 'dist');
const { checkBuild } = await import(pathToFileURL(join(root, '.ssr', 'entry-server.js')).href);

const errors = checkBuild(
  (file) => {
    const p = join(dist, file);
    return existsSync(p) ? readFileSync(p, 'utf8') : null;
  },
  (file) => existsSync(join(dist, file)),
);
if (errors.length) {
  console.error(`build check: ${errors.length} problem(s)\n  ${errors.join('\n  ')}`);
  process.exit(1);
}
console.log('build check: ok');
