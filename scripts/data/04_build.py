#!/usr/bin/env python3
"""Step 4. Assemble public/data/nouns.json. Needs no dumps: everything comes from this repository.

  intermediate/candidates.jsonl.gz   dictionary words with paradigms (step 2)
  translations/*.out.jsonl           model output: ru, tags, locPrep, review corrections, sets
  manual/*.json                      hand-made words, selection, patches (manual.py)
  names                              part of manual/words.json

usage: python3 -I 04_build.py [OUT_JSON]       (default: public/data/nouns.json)
"""
import json, sys, os, glob, gzip, collections
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
import manual

OUT = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'public', 'data', 'nouns.json')
TR_DIR = os.path.join(HERE, 'translations')
LOC_TAGS = {'building', 'place', 'geo', 'institution', 'room', 'event'}
FIELD_ORDER = ('id', 'lemma', 'gender', 'vzor', 'forms', 'ru', 'tags', 'rank', 'tier', 'irregular', 'sets', 'alt', 'only', 'locPrep')
SEL = manual.selection()
KEEP = set(SEL['keep'])
INC = set(SEL['include'])


def read_jsonl(pattern):
    for fn in sorted(glob.glob(os.path.join(TR_DIR, pattern))):
        for line in open(fn, encoding='utf8'):
            if line.strip():
                yield json.loads(line)


# ---- model output
tr = {o['key']: o for o in read_jsonl('batch_*.out.jsonl')}            # ru, tags, flag
for o in read_jsonl('loc_*.out.jsonl'):                                 # locPrep (v/na), ru_fix
    if o['key'] in tr:
        if o.get('locPrep') in ('v', 'na'):
            tr[o['key']]['locPrep'] = o['locPrep']
        if o.get('ru_fix'):
            tr[o['key']]['ru'] = o['ru_fix']
for o in read_jsonl('review_*.out.jsonl'):                              # second-model review: corrections only
    if o['key'] in tr:
        if o.get('ru_fix'): tr[o['key']]['ru'] = o['ru_fix']
        if o.get('tags_fix'): tr[o['key']]['tags'] = o['tags_fix']
        if o.get('drop'): tr[o['key']]['flag'] = 'drop'
SETS = {o['key']: o.get('sets') or [] for o in read_jsonl('sets_*.out.jsonl')}

# ---- items: dictionary words (candidates) + hand-made words
items, seen, stats = [], set(), collections.Counter()
with gzip.open(os.path.join(HERE, 'intermediate', 'candidates.jsonl.gz'), 'rt', encoding='utf8') as f:
    for line in f:
        c = json.loads(line)
        key = f"{c['lemma']}|{c['gender']}"
        if key in seen:
            continue
        seen.add(key)
        t = tr.get(key)
        if not t:
            stats['no translation'] += 1; continue
        if t.get('flag') == 'drop' and not c.get('model') and key not in KEEP:
            stats['dropped by model'] += 1; continue
        forms = c['forms']
        if c['gender'] == 'ma' and c['vzor'] in ('pán', 'muž'):
            for i in (2, 5):  # Dat/Loc sg: -ovi first for a single animate noun
                forms['sg'][i].sort(key=lambda v: not v.endswith('ovi'))
        if c['vzor'] in ('hrad', 'město') and len(forms['sg'][5]) > 1:
            # Loc sg doublet: the specific -e/-ě form (v domě, ve městě, v autě) goes before the general -u
            forms['sg'][5].sort(key=lambda v: not v.endswith(('e', 'ě')))
        tags = list(t['tags'])[:3]
        if c['geo'] and 'geo' not in tags:
            tags = ['geo']
        it = {'lemma': c['lemma'], 'gender': c['gender'], 'vzor': c['vzor'], 'forms': forms, 'ru': t['ru'].strip(),
              'tags': tags, 'score': c['score'], 'irregular': bool(c['irregular'])}
        for k in ('alt', 'only'):
            if c.get(k): it[k] = c[k]
        if t.get('locPrep'): it['locPrep'] = t['locPrep']
        it['key'] = key
        items.append(it)

for w in manual.words():
    key = f"{w['lemma']}|{w['gender']}"
    if key in seen:
        raise SystemExit(f'{key} is both a hand-made word and a candidate (re-run step 2)')
    seen.add(key)
    it = {'lemma': w['lemma'], 'gender': w['gender'], 'vzor': w['vzor'],
          'forms': {'sg': manual.cells(w['sg']), 'pl': manual.cells(w['pl'])}, 'ru': w['ru'], 'tags': w['tags'],
          'score': w['score'], 'irregular': w['irregular'], 'key': key, 'isname': bool(w.get('name'))}
    for k in ('alt', 'only', 'locPrep'):
        if w.get(k): it[k] = w[k]
    items.append(it)
    stats['manual words'] += 1

items.sort(key=lambda x: (-x['score'], x['lemma']))
ids = collections.Counter(x['lemma'].lower() for x in items)
used = collections.Counter()

# ---- tier: 1 = core (hand-made thematic list + most frequent common words, ~1100), 2 = next 2500 (and all first names), 3 = rest
tier = {}
n1 = 0
for x in items:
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

# ---- entries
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
        o['sets'] = list(SETS[x['key']])
    for k in ('alt', 'only', 'locPrep'):
        if k in x:
            o[k] = x[k]
    out.append(o)

print('manual patches applied:', manual.apply_patches(out))
for o in out:  # locPrep only makes sense for location-like words (decided after the patches may have changed the tags)
    if not set(o['tags']) & LOC_TAGS:
        o.pop('locPrep', None)
out = [{k: o[k] for k in FIELD_ORDER if k in o} for o in out]

os.makedirs(os.path.dirname(os.path.abspath(OUT)), exist_ok=True)
with open(OUT, 'w', encoding='utf8') as f:
    json.dump(out, f, ensure_ascii=False, separators=(',', ':'))
print('written', len(out), 'bytes', os.path.getsize(OUT), dict(stats))
