#!/usr/bin/env python3
"""Step 4. Assemble public/data/nouns.json from candidates + model translations + manual overrides + names.

usage: python3 -I 04_build.py WORK_DIR FREQ_FILE [OUT_JSON]
"""
import json, sys, os, glob, collections, unicodedata
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from vzory import classify, analyse
WORK, FREQ = sys.argv[1], sys.argv[2]
OUT = sys.argv[3] if len(sys.argv) > 3 else os.path.join(HERE, '..', '..', 'public', 'data', 'nouns.json')
TR_DIR = os.path.join(HERE, 'translations')
LOC_TAGS = {'building', 'place', 'geo', 'institution', 'room', 'event'}
OV = json.load(open(os.path.join(HERE, 'overrides.json'), encoding='utf8'))

tr = {}
for fn in sorted(glob.glob(os.path.join(TR_DIR, 'batch_*.out.jsonl'))):
    for line in open(fn, encoding='utf8'):
        if line.strip():
            o = json.loads(line)
            tr[o['key']] = o
for fn in sorted(glob.glob(os.path.join(TR_DIR, 'loc_*.out.jsonl'))):
    for line in open(fn, encoding='utf8'):
        if line.strip():
            o = json.loads(line)
            if o['key'] in tr:
                if o.get('locPrep') in ('v', 'na'):
                    tr[o['key']]['locPrep'] = o['locPrep']
                if o.get('ru_fix'):
                    tr[o['key']]['ru'] = o['ru_fix']
for fn in sorted(glob.glob(os.path.join(TR_DIR, 'review_*.out.jsonl'))):  # second-model review: corrections only
    for line in open(fn, encoding='utf8'):
        if line.strip():
            o = json.loads(line)
            if o['key'] in tr:
                if o.get('ru_fix'): tr[o['key']]['ru'] = o['ru_fix']
                if o.get('tags_fix'): tr[o['key']]['tags'] = o['tags_fix']
                if o.get('drop'): tr[o['key']]['flag'] = 'drop'
for k, fix in OV.get('translations', {}).items():  # manual corrections win
    tr.setdefault(k, {'key': k}).update(fix)

SETS = {}
for fn in sorted(glob.glob(os.path.join(TR_DIR, 'sets_*.out.jsonl'))):
    for line in open(fn, encoding='utf8'):
        if line.strip():
            o = json.loads(line)
            SETS[o['key']] = o.get('sets') or []
for k, v in OV.get('sets_fix', {}).items():  # manual set corrections win
    SETS[k] = v

SETS_REMOVE = OV.get('sets_remove', {})

freq = {}
for line in open(FREQ, encoding='utf8'):
    p = line.split()
    if len(p) == 2:
        freq[p[0]] = int(p[1])

items, seen, stats = [], set(), collections.Counter()
for line in open(os.path.join(WORK, 'candidates.jsonl'), encoding='utf8'):
    c = json.loads(line)
    key = f"{c['lemma']}|{c['gender']}"
    if key in seen:
        continue
    seen.add(key)
    t = tr.get(key)
    if not t:
        stats['no translation'] += 1; continue
    if t.get('flag') == 'drop' and not (c.get('model') or c.get('override')):
        stats['dropped by model'] += 1; continue
    forms = c['forms']
    if c['gender'] == 'ma' and c['vzor'] in ('pán', 'muž') and not c.get('override'):
        for i in (2, 5):  # Dat/Loc sg: -ovi first for a single animate noun
            forms['sg'][i].sort(key=lambda v: not v.endswith('ovi'))
    if c['vzor'] in ('hrad', 'město') and not c.get('override') and len(forms['sg'][5]) > 1:
        # Loc sg doublet: the specific -e/-ě form (v domě, ve městě, v autě) goes before the general -u
        forms['sg'][5].sort(key=lambda v: not v.endswith(('e', 'ě')))
    tags = list(t['tags'])[:3]
    if c['geo'] and 'geo' not in tags:
        tags = ['geo']
    it = {'lemma': c['lemma'], 'gender': c['gender'], 'vzor': c['vzor'], 'forms': forms, 'ru': t['ru'].strip(),
          'tags': tags, 'score': c['score'], 'irregular': bool(c['irregular'])}
    if c.get('alt'):
        it['alt'] = True
    if c.get('only'):
        it['only'] = c['only']
    if t.get('locPrep') and set(tags) & LOC_TAGS:
        it['locPrep'] = t['locPrep']
    it['key'] = key
    items.append(it)
    seen.add(key)

# hand-built entries (extra.json): words absent from / filtered out of the dumps
have = {x['lemma'] for x in items}
for e in json.load(open(os.path.join(HERE, 'extra.json'), encoding='utf8'))['extra']:
    if e['lemma'] in have:
        continue
    cells = lambda txt: [c.split('/') for c in txt.split()] if txt else [[] for _ in range(7)]
    forms = {'sg': cells(e['sg']), 'pl': cells(e['pl'])}
    uniq_forms = {v for n in forms for c in forms[n] for v in c}
    sc = sum(freq.get(v.lower(), 0) for v in uniq_forms)
    it = {'lemma': e['lemma'], 'gender': e['gender'], 'vzor': e['vzor'], 'forms': forms, 'ru': e['ru'], 'tags': e['tags'],
          'score': sc, 'irregular': e['irregular'], 'alt': True, 'key': f"{e['lemma']}|{e['gender']}"}
    if e.get('only'): it['only'] = e['only']
    if e.get('locPrep'): it['locPrep'] = e['locPrep']
    items.append(it)
    stats['extra'] += 1

for lemma, g, vzor, ru, sg in json.load(open(os.path.join(HERE, 'names.json'), encoding='utf8'))['names']:
    cells = [c.split('/') for c in sg.split()]
    score = sum(freq.get(v.lower(), 0) for v in {v for c in cells for v in c}) // 20  # names: keep them out of the very top
    items.append({'lemma': lemma, 'gender': g, 'vzor': vzor, 'forms': {'sg': cells, 'pl': [[] for _ in range(7)]},
                  'ru': ru, 'tags': ['person', 'name'], 'score': score, 'irregular': False, 'only': 'sg', 'key': f"{lemma}|{g}", 'isname': True,
                  **({'alt': True} if analyse(lemma, vzor, classify(lemma, g, {'sg': cells, 'pl': []})[1], {'sg': cells, 'pl': [[] for _ in range(7)]}, 'sg')[1] else {})})

items.sort(key=lambda x: (-x['score'], x['lemma']))
ids = collections.Counter(x['lemma'].lower() for x in items)
used = collections.Counter()
# tier: 1 = core (hand-made thematic list + most frequent common words, ~1100), 2 = next 2500, 3 = rest
INC = set(OV.get('include', []))
tier = {}
n1 = 0
for x in items:  # items are sorted by score
    if x['lemma'] in INC:
        tier[x['key']] = 1; n1 += 1
for x in items:
    if x['key'] in tier or x.get('isname') or 'geo' in x['tags']:
        continue
    if n1 < 1100:
        tier[x['key']] = 1; n1 += 1
n2 = 0
for x in items:
    if x['key'] in tier:
        continue
    if n2 < 2500 or x.get('isname'):
        tier[x['key']] = 2; n2 += 1
out = []
for rank, x in enumerate(items, 1):
    base = x['lemma']
    if ids[base.lower()] > 1:
        used[base.lower()] += 1
        _id = f"{base}-{used[base.lower()]}"
    else:
        _id = base
    o = {'id': _id, 'lemma': x['lemma'], 'gender': x['gender'], 'vzor': x['vzor'], 'forms': x['forms'], 'ru': x['ru'],
         'tags': x['tags'], 'rank': rank, 'tier': tier.get(x['key'], 3), 'irregular': x['irregular']}
    if x.get('isname'):
        o['sets'] = ['first-name']
    elif SETS.get(x['key']):
        keep = [c for c in SETS[x['key']] if c not in SETS_REMOVE.get(x['lemma'], [])]
        if keep:
            o['sets'] = keep
    for k in ('alt', 'only', 'locPrep'):
        if k in x:
            o[k] = x[k]
    out.append(o)
import apply_fixes
print('point fixes applied:', apply_fixes.apply(out))  # forms_fixes.json: hand-checked cell/translation patches
os.makedirs(os.path.dirname(OUT), exist_ok=True)
with open(OUT, 'w', encoding='utf8') as f:
    json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
print('written', len(out), 'bytes', os.path.getsize(OUT), dict(stats))
