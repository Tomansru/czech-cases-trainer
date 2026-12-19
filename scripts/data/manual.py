"""The manual layer: every hand-made decision of the pipeline lives in manual/*.json and is applied here.

  manual/selection.json  which dictionary words are taken (step 2) / rescued from a model drop (step 4)
  manual/words.json      words whose paradigm, translation and tags are entirely hand-made
  manual/patches.json    point corrections of built entries (key "lemma|gender")

Used by 02_candidates.py (selection, words) and 04_build.py (words, patches).
"""
import json, os

HERE = os.path.dirname(os.path.abspath(__file__))
MANUAL = os.path.join(HERE, 'manual')

SELECTION_KEYS = {'include', 'keep', 'drop', 'keep_both_genders', 'plural_only_keep', 'singular_only_keep'}
WORD_KEYS = {'lemma', 'gender', 'vzor', 'ru', 'tags', 'sg', 'pl', 'only', 'irregular', 'alt', 'locPrep', 'score', 'name'}
PATCH_KEYS = {'ru', 'tags', 'cells', 'only', 'irregular', 'demote', 'sets_remove'}
# fields a patch may not touch on a hand-made word: they are edited in manual/words.json
WORD_ONLY_FIELDS = {'ru', 'tags', 'cells', 'only', 'irregular'}


def _load(name):
    with open(os.path.join(MANUAL, name), encoding='utf8') as f:
        return json.load(f)


def selection():
    sel = _load('selection.json')
    if set(sel) != SELECTION_KEYS:
        raise SystemExit(f'manual/selection.json: keys must be exactly {sorted(SELECTION_KEYS)}')
    return sel


def cells(text):
    """'a/b c d ...' (7 space-separated cells, variants joined by '/') -> list of 7 variant lists"""
    return [c.split('/') for c in text.split()] if text else [[] for _ in range(7)]


def words():
    ws = _load('words.json')
    seen = set()
    for w in ws:
        bad = set(w) - WORD_KEYS
        if bad:
            raise SystemExit(f"manual/words.json {w.get('lemma')}: unknown fields {sorted(bad)}")
        key = f"{w['lemma']}|{w['gender']}"
        if key in seen:
            raise SystemExit(f'manual/words.json: duplicate {key}')
        seen.add(key)
        for n in ('sg', 'pl'):
            if w[n] and len(w[n].split()) != 7:
                raise SystemExit(f'manual/words.json {key}: {n} must have 7 cells')
    return ws


def apply_patches(entries):
    """Apply manual/patches.json to the built entries (dicts of nouns.json). Returns the number of changes."""
    patches = _load('patches.json')
    by = {f"{e['lemma']}|{e['gender']}": e for e in entries}
    manual_keys = {f"{w['lemma']}|{w['gender']}" for w in words()}
    n = 0
    for key, p in patches.items():
        e = by.get(key)
        if e is None:
            raise SystemExit(f'manual/patches.json: no entry {key}')
        if set(p) - PATCH_KEYS:
            raise SystemExit(f'manual/patches.json {key}: unknown fields {sorted(set(p) - PATCH_KEYS)}')
        if key in manual_keys and set(p) & WORD_ONLY_FIELDS:
            raise SystemExit(f'manual/patches.json {key}: hand-made word, edit manual/words.json instead')
        for c, v in p.get('cells', {}).items():  # "sg2" -> Gen sg; full variant list, preferred first
            e['forms'][c[:2]][int(c[2]) - 1] = list(v); n += 1
        if 'only' in p:  # the cells of the other number are emptied
            e['only'] = p['only']
            e['forms']['pl' if p['only'] == 'sg' else 'sg'] = [[] for _ in range(7)]; n += 1
        if 'ru' in p:
            e['ru'] = p['ru']; n += 1
        if 'tags' in p:
            e['tags'] = list(p['tags']); n += 1
        if p.get('irregular'):
            e['irregular'] = True; n += 1
        if 'sets_remove' in p and 'sets' in e:
            keep = [s for s in e['sets'] if s not in p['sets_remove']]
            if keep: e['sets'] = keep
            else: del e['sets']
            n += 1
        if p.get('demote'):  # the entry stays (id/rank) but is never picked as core vocabulary or by sets
            e['tier'] = 3; e.pop('sets', None); n += 1
    return n
