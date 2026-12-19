/**
 * Random substitutions into public/data/templates.json for manual proof-reading, rendered by the app engine.
 * The content checks (schema, quotas, triggers, words per slot) are a test: src/domain/templates.realdata.test.ts.
 *
 *   npm run templates:sample -- [--samples=2] [--seed=1] [--id=prefix] [--out=file]
 */
import { readFileSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import { buildDictionary } from '../src/domain/dictionary';
import { buildTemplateSet, renderTemplate, slotCandidates } from '../src/domain/templates';
import { createRng } from '../src/domain/rng';
import type { TemplatesFile } from '../src/domain/types';

const args = Object.fromEntries(
  process.argv.slice(2).map((a) => {
    const [k, v] = a.replace(/^--/, '').split('=');
    return [k, v ?? 'true'];
  }),
);
const samples = Number(args.samples ?? 2);
const rng = createRng(Number(args.seed ?? Date.now()) >>> 0);

const root = resolve(import.meta.dirname, '..');
const dict = buildDictionary(JSON.parse(readFileSync(resolve(root, 'public/data/nouns.json'), 'utf8')));
const set = buildTemplateSet(JSON.parse(readFileSync(resolve(root, 'public/data/templates.json'), 'utf8')) as TemplatesFile);
const templates = set.templates.filter((t) => !args.id || t.id.startsWith(args.id));

const lines: string[] = [];
const reachable = new Set<string>();
const counts: number[] = [];
for (const t of templates) {
  const cands = slotCandidates(t, dict);
  counts.push(cands.length);
  for (const n of cands) reachable.add(n.id);
  for (let i = 0; i < samples && cands.length; i++) {
    const n = cands[Math.floor(rng() * cands.length)];
    const r = renderTemplate(t, n, set);
    lines.push(`${t.id.padEnd(18)} [${cands.length}] ${r.full}   // ${r.ru}`);
  }
}
counts.sort((a, b) => a - b);

const head = [
  `Templates: ${templates.length}; words per slot: min ${counts[0] ?? 0}, median ${counts[counts.length >> 1] ?? 0}`,
  `Dictionary: ${dict.nouns.length} words, reachable through templates: ${reachable.size}`,
  ...(set.warnings.length ? [`Engine warnings (${set.warnings.length}):`, ...set.warnings.map((w) => `  ! ${w}`)] : []),
];
console.log(head.join('\n'));
if (args.out) {
  writeFileSync(args.out, lines.join('\n') + '\n');
  console.log(`Substitutions (${lines.length}) written to ${args.out}`);
} else if (lines.length) console.log('\n' + lines.join('\n'));
