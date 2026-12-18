#!/usr/bin/env node
// Валидатор public/data/templates.json (Node >= 20, без зависимостей).
// Использование: node scripts/validate-templates.mjs [--samples=2] [--seed=1] [--no-samples] [--out=файл]
// Проверяет схему и квоты (docs/SPEC.md, 5.3), считает подходящие слова по public/data/nouns.json
// (если файл есть) и печатает случайные подстановки для ручной вычитки.
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const TPL_PATH = path.join(ROOT, 'public/data/templates.json');
const NOUNS_PATH = path.join(ROOT, 'public/data/nouns.json');
const args = Object.fromEntries(process.argv.slice(2).map(a => { const [k, v] = a.replace(/^--/, '').split('='); return [k, v ?? true]; }));
const SAMPLES = args['no-samples'] ? 0 : Number(args.samples ?? 2);
const MIN_TOTAL = 320;
const WARN_BELOW = 5;
const NEWS = Number(args.new ?? 0);

let seed = Number(args.seed ?? Date.now()) >>> 0;
const rnd = () => { seed = (seed + 0x6D2B79F5) >>> 0; let t = seed; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

const errors = [], warnings = [];
const err = (id, m) => errors.push(`${id}: ${m}`);
const warn = (id, m) => warnings.push(`${id}: ${m}`);

const GENDERS = ['ma', 'mi', 'f', 'n'];
const KINDS = ['prep', 'verb', 'numeral', 'quantity', 'function', 'address'];
const TAGS = ['person','profession','family','name','animal','food','drink','building','place','geo','room','furniture','object','tool','vehicle','clothing','body','nature','time','abstract','event','document','institution','material'];
const SETS_PATH = path.join(ROOT, 'scripts/data/sets.json');
const SETS = new Set(Object.keys(JSON.parse(fs.readFileSync(SETS_PATH, 'utf8')).sets));
const VZORY = ['pán','muž','předseda','soudce','hrad','stroj','žena','růže','píseň','kost','město','moře','kuře','stavení'];

let file;
try { file = JSON.parse(fs.readFileSync(TPL_PATH, 'utf8')); } catch (e) { console.error('Не удалось прочитать templates.json:', e.message); process.exit(1); }
const { templates, agr = {} } = file;
if (file.version !== 1) err('file', 'version должен быть 1');
if (!Array.isArray(templates)) { console.error('templates не массив'); process.exit(1); }

for (const [k, v] of Object.entries(agr)) {
  for (const g of GENDERS) if (typeof v?.[g] !== 'string' || !v[g]) err(`agr.${k}`, `нет формы для рода ${g}`);
}

// ---------- схема ----------
const ids = new Set();
const contrast = new Map();
const cssSeen = new Map();
for (const t of templates) {
  const id = t.id ?? '(без id)';
  if (!t.id || ids.has(t.id)) err(id, 'id отсутствует или повторяется'); ids.add(t.id);
  if (typeof t.cs !== 'string' || typeof t.ru !== 'string') { err(id, 'cs/ru должны быть строками'); continue; }
  if ((t.cs.match(/\{slot\}/g) || []).length !== 1) err(id, 'в cs должен быть ровно один {slot}');
  if ((t.ru.match(/\{ru\}/g) || []).length !== 1) err(id, 'в ru должен быть ровно один {ru}');
  if (/\[\{ru\}\]/.test(t.ru)) warn(id, 'в ru скобки вокруг {ru} добавляет движок — уберите ручные [ ]');
  for (const m of t.cs.matchAll(/\{agr:([^}]+)\}/g)) if (!agr[m[1]]) err(id, `agr «${m[1]}» не определён`);
  for (const m of t.cs.matchAll(/\{prep:([^}]+)\}/g)) if (!['v', 'k', 's', 'z'].includes(m[1])) err(id, `неизвестный prep «${m[1]}»`);
  const stripped = t.cs.replace(/\{slot\}|\{agr:[^}]+\}|\{prep:[^}]+\}/g, '');
  if (/[{}]/.test(stripped)) err(id, 'лишние фигурные скобки');
  const opens = (t.cs.match(/\[\[/g) || []).length, closes = (t.cs.match(/\]\]/g) || []).length;
  if (opens !== closes || opens > 1) err(id, 'ожидается не более одной пары [[...]] (триггер подсвечивается; у «функциональных» шаблонов без явного триггера пары нет)');
  if (!(Number.isInteger(t.case) && t.case >= 1 && t.case <= 7)) err(id, 'case 1..7');
  if (!['sg', 'pl'].includes(t.number)) err(id, 'number sg|pl');
  if (!KINDS.includes(t.trigger?.kind) || !t.trigger?.key) err(id, 'trigger.kind/key');
  if (!t.why || t.why.length < 10) err(id, 'пустое why');
  if (![1, 2, 3].includes(t.level)) err(id, 'level 1..3');
  if (t.case === 5 && t.number === 'pl' && t.ruTrap) err(id, 'ruTrap про звательный не нужен во мн. числе (Voc = Nom)');
  if (/[a-zA-Z]/.test(t.ru.replace(/\{ru\}/g, ''))) warn(id, 'латиница в русском каркасе');
  const s = t.slot ?? {};
  if (s.gender && !s.gender.every(g => GENDERS.includes(g))) err(id, 'slot.gender');
  for (const k of ['tagsAny', 'tagsNone']) if (s[k]) for (const x of s[k]) if (!TAGS.includes(x)) err(id, `неизвестный тег ${x}`);
  if (s.vzor) for (const x of s.vzor) if (!VZORY.includes(x)) err(id, `неизвестный vzor ${x}`);
  if (s.sets) { if (!Array.isArray(s.sets) || !s.sets.length || !s.sets.every(x => SETS.has(x))) err(id, 'slot.sets: неизвестный класс'); if (s.sets.includes('first-name') && s.sets.length > 1) warn(id, 'first-name лучше отдельным слотом'); }
  if (s.maxTier !== undefined && ![1, 2, 3].includes(s.maxTier)) err(id, 'slot.maxTier 1..3');
  if (!s.include && !s.tagsAny && !s.gender && !s.vzor && !s.sets) err(id, 'slot без ограничений недопустим');
  if (s.include && s.include.length < 3) warn(id, `include короткий (${s.include.length})`);
  if (t.contrast) { if (!contrast.has(t.contrast)) contrast.set(t.contrast, []); contrast.get(t.contrast).push(t); }
  const dup = `${t.case}|${t.number}|${t.cs}`;
  if (cssSeen.has(dup)) warn(id, `повторяет cs шаблона ${cssSeen.get(dup)} (при другом списке слов — лучше объединить)`); else cssSeen.set(dup, id);
}

// ---------- контрастные пары ----------
const DIR_PREPS = ['na', 'za', 'před', 'nad', 'pod', 'mezi'];
const pairsPerPrep = Object.fromEntries(DIR_PREPS.map(p => [p, 0]));
for (const [cid, list] of contrast) {
  const cases = list.map(t => t.case).sort().join(',');
  const prepKeys = new Set(list.map(t => t.trigger.key));
  const ok = list.length === 2 && prepKeys.size === 1 && (cases === '4,6' || cases === '4,7');
  if (!ok) err(`contrast:${cid}`, `группа должна быть парой (4. pád + 6./7. pád) с одним trigger.key; сейчас: ${list.map(t => t.id + '/' + t.case).join(' ')}`);
  else {
    const [a, b] = list;
    const sa = JSON.stringify(a.slot.include ?? a.slot), sb = JSON.stringify(b.slot.include ?? b.slot);
    if (sa !== sb) warn(`contrast:${cid}`, 'у пары разные ограничения слота (для «парного примера» лучше одинаковые)');
    if (a.number !== b.number) err(`contrast:${cid}`, 'число в паре должно совпадать');
    pairsPerPrep[a.trigger.key] = (pairsPerPrep[a.trigger.key] ?? 0) + 1;
  }
}
for (const p of DIR_PREPS) if (pairsPerPrep[p] < 2) err('contrast', `для предлога ${p} меньше 2 пар (${pairsPerPrep[p]})`);

// ---------- квоты ----------
const QUOTA = { 1: [8, 12], 2: [20, 24], 3: [13, 14], 4: [20, 22], 5: [7, 6], 6: [16, 16], 7: [16, 18] };
const total = templates.length;
if (total < MIN_TOTAL) err('quota', `шаблонов ${total} < ${MIN_TOTAL}`);
const dist = {};
for (let c = 1; c <= 7; c++) dist[c] = { sg: 0, pl: 0 };
for (const t of templates) if (dist[t.case]) dist[t.case][t.number]++;
const tablo = [];
for (let c = 1; c <= 7; c++) {
  const n = dist[c].sg + dist[c].pl, pct = n / total * 100, [target, minPl] = QUOTA[c];
  tablo.push(`  ${c}. pád: всего ${String(n).padStart(3)} (${pct.toFixed(1)}%, цель ${target}±3)  sg ${String(dist[c].sg).padStart(3)}  pl ${String(dist[c].pl).padStart(3)} (мин. ${minPl})`);
  if (Math.abs(pct - target) > 3) err('quota', `${c}. pád: доля ${pct.toFixed(1)}% вне допуска ${target}±3`);
  const needPl = Math.max(minPl, Math.ceil(minPl * total / 300));
  if (dist[c].pl < minPl) err('quota', `${c}. pád: мн. ч. ${dist[c].pl} < ${minPl}`);
  else if (dist[c].pl < needPl) warn('quota', `${c}. pád: мн. ч. ${dist[c].pl} < ${needPl} (пропорционально объёму набора)`);
}
const lvl = [0, 0, 0, 0]; for (const t of templates) lvl[t.level]++;

// ---------- обязательные триггеры ----------
const REQUIRED = {
  2: ['bez', 'do', 'od', 'z', 'u', 'vedle', 'kolem', 'blízko', 'místo', 'během', 'podle', 'kromě', 'uprostřed', 'bát se', 'zeptat se', 'všimnout si', 'účastnit se', 'kolik', 'mnoho', 'málo', 'několik', '5+', 'kilo', 'litr', 'kousek', 'trochu', 'sklenice', 'possession'],
  3: ['k', 'kvůli', 'díky', 'proti', 'naproti', 'pomáhat', 'rozumět', 'věřit', 'děkovat', 'telefonovat', 'volat', 'dát', 'říct', 'psát', 'líbit se', 'chutnat', 'patřit', 'vadit', 'gratulovat', 'věk'],
  4: ['vidět', 'znát', 'mít', 'hledat', 'kupovat', 'číst', 'jíst', 'pít', 'potřebovat', 'chtít', 'mít rád', 'pro', 'přes', 'čekat na', 'dívat se na', 'myslet na', 'těšit se na', 'zajímat se o', 'starat se o', 'prosit o', 'na', 'za', 'před', 'nad', 'pod', 'mezi', 'v den', 'za čas'],
  5: ['pane', 'paní', 'family', 'animal', 'vážení'],
  6: ['v', 'na', 'o', 'po', 'při'],
  7: ['s', 'před', 'za', 'nad', 'pod', 'mezi', 'doprava', 'nástroj', 'být', 'stát se', 'zabývat se', 'chlubit se', 'cesta'],
};
const trigCount = {};
for (const t of templates) { const k = `${t.case}|${t.trigger.key}`; trigCount[k] = (trigCount[k] || 0) + 1; }
const coverage = [];
for (const [c, keys] of Object.entries(REQUIRED)) for (const k of keys) {
  const n = trigCount[`${c}|${k}`] || 0;
  if (n === 0) err('triggers', `${c}. pád: нет шаблонов с триггером «${k}»`);
  else if (n < 3) coverage.push(`${c}:${k}=${n}`);
  // на предлоги — и ед., и мн. число
}
const PREP_BOTH = { 2: ['bez', 'do', 'od', 'z', 'u', 'vedle', 'kolem', 'blízko', 'místo', 'během', 'podle', 'kromě', 'uprostřed'], 3: ['k', 'kvůli', 'díky', 'proti', 'naproti'], 4: ['na', 'za', 'před', 'pro'], 6: ['v', 'na', 'o', 'po', 'při'], 7: ['s', 'před', 'za', 'nad', 'pod', 'mezi'] };
for (const [c, keys] of Object.entries(PREP_BOTH)) for (const k of keys) {
  const sub = templates.filter(t => t.case == c && t.trigger.key === k);
  if (sub.length && k !== 'mezi' && !sub.some(t => t.number === 'sg')) warn('triggers', `${c}. pád «${k}»: нет шаблона в ед. числе`);
  if (sub.length && !sub.some(t => t.number === 'pl')) warn('triggers', `${c}. pád «${k}»: нет шаблона во мн. числе`);
}

// ---------- словарь ----------
const N = { sg: 0, pl: 1 };
function vocalize(prep, next, overrides = {}) {
  const w = next.toLowerCase().replace(/[^a-záčďéěíňóřšťúůýž]/g, '');
  const ov = overrides[`${prep}|${w}`]; if (ov) return ov;
  const f = w.startsWith('ch') ? 'ch' : w[0];
  const sib = c => 'szšž'.includes(c);
  const cons = c => c && !'aeiouyáéěíóúůý'.includes(c);
  const two = w.slice(0, 2), three = w.slice(0, 3);
  switch (prep) {
    case 'v': return (f === 'v' || f === 'f' || (sib(f) && cons(w[1])) || ['tř', 'čt', 'dv', 'dn', 'dř', 'hř', 'hv', 'mě', 'ml', 'ms', 'lh', 'lv', 'jm', 'sn', 'tm'].includes(two)) ? 've' : 'v';
    case 'k': return (f === 'k' || f === 'g' || (sib(f) && cons(w[1])) || ['ps', 'dv', 'dn', 'vš', 'vz', 'mn', 'lv', 'hř'].includes(two)) ? 'ke' : 'k';
    case 's': return ('szšž'.includes(f) || ['ps', 'mn', 'dv', 'lv', 'vš', 'vz', 'čt', 'ct', 'rt'].includes(two)) ? 'se' : 's';
    case 'z': return ('szšž'.includes(f) || ['ps', 'dv', 'dn', 'dř', 'tř', 'lv', 'hř', 'vs', 'vš', 'vz', 'ms', 'mn'].includes(two)) ? 'ze' : 'z';
  }
  return prep;
}

function candidates(t, nouns, useSets = true) {
  const s = t.slot, inc = s.include && new Set(s.include);
  const sets = useSets && s.sets?.length ? new Set(s.sets) : null;
  return nouns.filter(n => {
    if (inc && inc.has(n.lemma)) { /* явный список: род/теги не проверяются */ }
    else if (sets) {
      // слово из класса: класс + (необязательные) ограничения рода/образца/locPrep/maxTier
      if (!n.sets?.some(x => sets.has(x))) return false;
      if ((n.tier ?? 3) > (s.maxTier ?? 2)) return false; // по умолчанию maxTier = 2 (как в движке: DEFAULT_SET_MAX_TIER)
      if (s.gender && !s.gender.includes(n.gender)) return false;
      if (s.vzor && !s.vzor.includes(n.vzor)) return false;
      if (s.locPrep && (n.locPrep ?? 'v') !== s.locPrep) return false;
      if (s.tagsAny && !s.tagsAny.some(x => n.tags.includes(x))) return false;
    } else if (inc) return false;
    else {
      if (s.gender && !s.gender.includes(n.gender)) return false;
      if (s.tagsAny && !s.tagsAny.some(x => n.tags.includes(x))) return false;
      if (s.vzor && !s.vzor.includes(n.vzor)) return false;
      if (s.locPrep && (n.locPrep ?? 'v') !== s.locPrep) return false;
    }
    if (s.tagsNone && s.tagsNone.some(x => n.tags.includes(x))) return false;
    if (s.exclude?.includes(n.lemma)) return false;
    if (s.maxRank && n.rank > s.maxRank) return false;
    const cell = n.forms?.[t.number]?.[t.case - 1];
    return Array.isArray(cell) && cell.length > 0 && cell[0];
  });
}

function render(t, noun) {
  const parts = [];
  let s = t.cs.replace(/\{agr:([^}]+)\}/g, (_, k) => agr[k][noun.gender]).replace('{slot}', noun.forms[t.number][t.case - 1][0]);
  s = s.replace(/\[\[|\]\]/g, '');
  s = s.replace(/\{prep:(\w)\}(\s*)([^\s]*)/g, (_, p, sp, nxt) => vocalize(p, nxt, file.prepOverrides) + sp + nxt);
  return s.charAt(0).toUpperCase() + s.slice(1);
}

let nouns = null;
const out = [];
const newOut = [];
const tagUse = {};
if (fs.existsSync(NOUNS_PATH)) {
  try { nouns = JSON.parse(fs.readFileSync(NOUNS_PATH, 'utf8')); } catch (e) { warn('nouns', 'nouns.json не читается: ' + e.message); }
}
if (nouns) {
  const lemmas = new Set(nouns.map(n => n.lemma));
  const missingAll = new Map();
  for (const t of templates) {
    if (t.slot.include) for (const w of t.slot.include) if (!lemmas.has(w)) { if (!missingAll.has(w)) missingAll.set(w, []); missingAll.get(w).push(t.id); }
    for (const x of t.slot.tagsAny ?? []) tagUse[x] = (tagUse[x] || 0) + 1;
    const c = candidates(t, nouns);
    if (c.length === 0) err(t.id, 'нет ни одного подходящего слова в словаре');
    else if (c.length < WARN_BELOW) warn(t.id, `мало подходящих слов: ${c.length} (${c.map(n => n.lemma).join(', ')})`);
    t._n = c.length;
    if (NEWS && t.slot.sets) {
      const inc = new Set(t.slot.include ?? []);
      const fresh = c.filter(n => !inc.has(n.lemma));
      for (let i = 0; i < NEWS && fresh.length; i++) {
        const n = fresh[Math.floor(rnd() * fresh.length)];
        newOut.push(`${t.id.padEnd(16)} ${render(t, n)}  // ${n.ru}`);
      }
    }
    for (let i = 0; i < SAMPLES && c.length; i++) {
      const n = c[Math.floor(rnd() * c.length)];
      out.push(`${t.id.padEnd(18)} [${c.length}] ${render(t, n)}   // ${t.ru.replace('{ru}', '[' + n.ru + ']')}`);
    }
  }
  if (missingAll.size) warn('словарь', 'нет в словаре (из include): ' + [...missingAll.keys()].join(', '));
  const used = {};
  for (const t of templates) for (const w of t.slot.include ?? []) used[w] = (used[w] || 0) + 1;
  const top = Object.entries(used).sort((a, b) => b[1] - a[1]).slice(0, 15).map(([w, k]) => `${w}×${k}`);
  console.log('Чаще всего в include:', top.join(' '));
} else {
  console.log('public/data/nouns.json не найден — проверка слов пропущена.');
}

// ---------- покрытие словаря ----------
if (nouns) {
  const reach = new Set(), reachOld = new Set();
  for (const t of templates) {
    for (const n of candidates(t, nouns, true)) reach.add(n.id);
    for (const n of candidates(t, nouns, false)) reachOld.add(n.id);
  }
  const withSets = templates.filter(t => t.slot.sets).length;
  console.log(`Покрытие: слов в словаре ${nouns.length}; достижимо через шаблоны без sets ${reachOld.size}, с sets ${reach.size}; шаблонов со sets ${withSets}`);
  if (args.stats) {
    const byTier = [1, 2, 3].map(k => `tier${k}: ${nouns.filter(n => n.tier === k && reach.has(n.id)).length}/${nouns.filter(n => n.tier === k).length}`);
    console.log('  ' + byTier.join('  '));
  }
}

// ---------- вывод ----------
console.log(`\nШаблонов: ${total}   level 1/2/3: ${lvl[1]}/${lvl[2]}/${lvl[3]}`);
console.log(tablo.join('\n'));
if (coverage.length) console.log('Триггеры с <3 шаблонами:', coverage.join(' '));
if (nouns) console.log('Кандидатов на шаблон: мин', Math.min(...templates.map(t => t._n)), 'медиана', templates.map(t => t._n).sort((a, b) => a - b)[total >> 1]);
if (SAMPLES && out.length) {
  if (args.out) { fs.writeFileSync(args.out, out.join('\n') + '\n'); console.log(`\nПодстановки (${out.length}) записаны в ${args.out}`); }
  else console.log('\n--- подстановки ---\n' + out.join('\n'));
}
if (NEWS && args.newout) { fs.writeFileSync(args.newout, newOut.join('\n') + '\n'); console.log(`Подстановки новых слов (${newOut.length}) записаны в ${args.newout}`); }
if (warnings.length) console.log(`\nПредупреждения (${warnings.length}):\n` + warnings.map(w => '  ! ' + w).join('\n'));
if (errors.length) { console.log(`\nОШИБКИ (${errors.length}):\n` + errors.map(e => '  X ' + e).join('\n')); process.exit(1); }
console.log('\nOK: ошибок нет.');
