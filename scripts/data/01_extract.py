#!/usr/bin/env python3
"""Step 1. Extract Czech noun entries (paradigms, gender, glosses, labels) from the
three kaikki.org Wiktionary extracts into one compact JSONL.

usage: python3 -I 01_extract.py DUMPS_DIR WORK_DIR
  DUMPS_DIR must contain en-Czech.jsonl, cs-cestina.jsonl, ru-Czech.jsonl (see README)
  writes WORK_DIR/raw_nouns.jsonl
"""
import json, re, sys, unicodedata, os

DUMPS, WORK = sys.argv[1], sys.argv[2]
CASES = ['nominative', 'genitive', 'dative', 'accusative', 'vocative', 'locative', 'instrumental']
CZ = re.compile(r"^[a-záčďéěíňóřšťúůýž]+$", re.I)


def clean(form):
    """'hradě / hradu*' -> ['hradě', 'hradu']; returns [] if unusable."""
    form = unicodedata.normalize('NFC', form)
    form = re.sub(r"\([^)]*\)|\[[^\]]*\]", "", form).replace('*', '')
    out = []
    for p in re.split(r"\s*/\s*|\s*,\s*|\s+nebo\s+|\s+or\s+", form):
        p = p.strip()
        if p and CZ.match(p) and p not in out:
            out.append(p)
    return out


def table(forms, word, fill_missing):
    t = {'sg': [[] for _ in range(7)], 'pl': [[] for _ in range(7)]}
    # forms carrying an extra note (raw_tags) go last: they are only used for cells that stay empty
    for f in sorted(forms, key=lambda f: bool(f.get('raw_tags'))):
        tags = set(f.get('tags') or [])
        num = 'sg' if 'singular' in tags else 'pl' if 'plural' in tags else None
        case = [c for c in CASES if c in tags]
        if not num or len(case) != 1 or len(tags) != 2:
            continue  # extra tags = dialectal/rare/uncommon etc.
        cell = t[num][CASES.index(case[0])]
        if f.get('raw_tags') and cell:
            continue
        for v in clean(f['form']):
            if v not in cell:
                cell.append(v)
    filled = sum(1 for n in t for c in t[n] if c)
    if fill_missing and filled >= 3:
        # cs/ru Wiktionary extracts omit cells that are identical to the lemma
        sg_other = any(t['sg'][i] for i in (1, 2, 5, 6))
        pl_any = any(t['pl'][i] for i in range(7))
        if sg_other:
            for i in range(7):
                if not t['sg'][i]:
                    t['sg'][i] = [word]
        if pl_any and sg_other:
            for i in range(7):
                if not t['pl'][i]:
                    t['pl'][i] = [word]
        elif pl_any:  # plural-only table: lemma is the nominative plural
            for i in (0, 3, 4):
                if not t['pl'][i]:
                    t['pl'][i] = [word]
    return t


def gender_from_tags(tags):
    tags = set(tags or [])
    g = []
    if 'masculine' in tags:
        if 'animate' in tags: g.append('ma')
        if 'inanimate' in tags: g.append('mi')
    if 'feminine' in tags: g.append('f')
    if 'neuter' in tags: g.append('n')
    return g


def sense_info(senses, n=4):
    gl, labels, formof = [], [], 0
    for s in senses:
        tags = list(s.get('tags') or []) + list(s.get('raw_tags') or [])
        if 'form-of' in tags:
            formof += 1
            continue
        g = (s.get('glosses') or [''])[-1].strip()
        if g and len(gl) < n:
            gl.append(g[:120])
        labels.append(tags)
    return gl, labels, formof


out = open(os.path.join(WORK, 'raw_nouns.jsonl'), 'w', encoding='utf8')
stats = {}


def emit(rec):
    stats[rec['src']] = stats.get(rec['src'], 0) + 1
    out.write(json.dumps(rec, ensure_ascii=False) + '\n')


nonnoun = set()


def note_nonnoun(o):
    """remember words/forms of non-noun entries: used to discount homographs in frequency counts."""
    nonnoun.add(o['word'].lower())
    for f in o.get('forms', []):
        if not ({'table-tags', 'inflection-template', 'class'} & set(f.get('tags') or [])):
            for v in clean(f['form']):
                nonnoun.add(v.lower())


# ---- English Wiktionary
for line in open(os.path.join(DUMPS, 'en-Czech.jsonl'), encoding='utf8'):
    o = json.loads(line)
    if o.get('pos') not in ('noun', 'name'):
        note_nonnoun(o)
        continue
    ht = (o.get('head_templates') or [{}])[0]
    if not ht.get('name', '').startswith(('cs-noun', 'cs-proper', 'cs-prop')):
        continue
    garg = ht.get('args', {}).get('1', '')
    only = None
    gs = []
    for g in garg.split(','):
        g = re.sub(r"<.*", "", g)
        if g.endswith('-p'):
            only = 'pl'; g = g[:-2]
        g = {'m-an': 'ma', 'm-in': 'mi', 'f': 'f', 'n': 'n'}.get(g)
        if g: gs.append(g)
    gl, labels, formof = sense_info(o.get('senses', []))
    if not gl:
        continue
    flat = {t for l in labels for t in l}
    first = set(labels[0]) if labels else set()
    if 'singular-only' in first or 'uncountable' in first: only = only or 'sg'
    if 'plural-only' in first: only = 'pl'
    emit({'src': 'en', 'word': unicodedata.normalize('NFC', o['word']), 'g': gs, 'only': only,
          'proper': ht['name'] != 'cs-noun' or o['pos'] == 'name',
          'forms': table([f for f in o.get('forms', []) if f.get('source') == 'declension'], o['word'], False),
          'gl': gl, 'labels': labels, 'ety': o.get('etymology_number', 0),
          'indecl': 'indeclinable' in flat})

# ---- Czech Wiktionary
for line in open(os.path.join(DUMPS, 'cs-cestina.jsonl'), encoding='utf8'):
    o = json.loads(line)
    if o.get('pos') != 'noun':
        if o.get('pos') != 'abbrev':
            note_nonnoun(o)
        continue
    gl, labels, formof = sense_info(o.get('senses', []))
    if not gl:
        continue
    raw = ' '.join(o.get('raw_tags') or [])
    tags = o.get('tags') or []
    only = 'pl' if ('multiplicative' in tags or 'pomnožné' in raw) else None
    ru = []
    for t in o.get('translations', []):
        if t.get('lang_code') == 'ru' and t.get('word') and t['word'] not in ru:
            ru.append(t['word'])
    emit({'src': 'cs', 'word': unicodedata.normalize('NFC', o['word']), 'g': gender_from_tags(tags), 'only': only,
          'proper': 'vlastní' in raw or 'proprium' in raw,
          'forms': table(o.get('forms', []), o['word'], True),
          'gl': gl[:2], 'ru': ru[:6], 'labels': labels,
          'indecl': 'nesklonné' in raw, 'adj': 'zpodstatnělé' in raw or 'přídavné' in raw,
          'verbal': 'verbální' in raw or 'slovesné' in raw})

# ---- Russian Wiktionary
for line in open(os.path.join(DUMPS, 'ru-Czech.jsonl'), encoding='utf8'):
    o = json.loads(line)
    if o.get('pos') != 'noun':
        continue
    gl, labels, formof = sense_info(o.get('senses', []))
    if not gl:
        continue
    forms = [f for f in o.get('forms', []) if '{' not in f['form']]
    emit({'src': 'ru', 'word': unicodedata.normalize('NFC', o['word']), 'g': gender_from_tags(o.get('tags')),
          'forms': table(forms, o['word'], True), 'gl': gl, 'labels': labels})

out.close()
with open(os.path.join(WORK, 'nonnoun_forms.txt'), 'w', encoding='utf8') as f:
    f.write('\n'.join(sorted(nonnoun)))
print(stats)
