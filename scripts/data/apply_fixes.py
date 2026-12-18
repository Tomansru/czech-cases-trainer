#!/usr/bin/env python3
"""Point fixes of paradigm cells / translations after the build (data: forms_fixes.json).

forms_fixes.json:
  cells: {id: {"sg2": [variants], ...}}   replace one cell (full list of variants, preferred first)
  ru:    {id: "translation"}
  irregular: [ids]  mark as irregular
  set:   {id: {"gender":..,"vzor":..,"only":.. or null,"sg": "cells", "pl": "cells"}}  whole paradigm ('/'-joined variants, space-separated cells)
  only:  {id: "sg"|"pl"}  restrict to one number (cells of the other number are emptied)
  demote: [ids]  keep the entry (id/rank stay) but tier -> 3 and drop `sets` (dubious words: never picked by sets / core vocab)
Usable as a module (apply(list_of_entries)) from 04_build.py, or standalone on an existing nouns.json:
  python3 -I apply_fixes.py [NOUNS_JSON]     (idempotent)
"""
import json, os, sys
HERE = os.path.dirname(os.path.abspath(__file__))

def apply(entries):
    fx = json.load(open(os.path.join(HERE, 'forms_fixes.json'), encoding='utf8'))
    by = {e['id']: e for e in entries}
    n = 0
    for i, cells in fx.get('cells', {}).items():
        e = by.get(i)
        if not e: print('fix: missing id', i); continue
        for c, v in cells.items():
            e['forms'][c[:2]][int(c[2]) - 1] = list(v); n += 1
    for i in fx.get('irregular', []):
        if i in by: by[i]['irregular'] = True; n += 1
    for i, ru in fx.get('ru', {}).items():
        e = by.get(i)
        if not e: print('fix: missing id', i); continue
        e['ru'] = ru; n += 1
    for i, o in fx.get('only', {}).items():
        e = by.get(i)
        if not e: print('fix: missing id', i); continue
        e['only'] = o
        e['forms']['pl' if o == 'sg' else 'sg'] = [[] for _ in range(7)]; n += 1
    for i in fx.get('demote', []):
        e = by.get(i)
        if not e: print('fix: missing id', i); continue
        e['tier'] = 3; e.pop('sets', None); n += 1
    for i, s in fx.get('set', {}).items():
        e = by.get(i)
        if not e: print('fix: missing id', i); continue
        cells = lambda t: [c.split('/') for c in t.split()] if t else [[] for _ in range(7)]
        e['gender'], e['vzor'] = s['gender'], s['vzor']
        e['forms'] = {'sg': cells(s['sg']), 'pl': cells(s['pl'])}
        if s.get('only'): e['only'] = s['only']
        else: e.pop('only', None)
        n += 1
    return n

if __name__ == '__main__':
    p = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'public', 'data', 'nouns.json')
    data = json.load(open(p, encoding='utf8'))
    print('applied', apply(data))
    json.dump(data, open(p, 'w', encoding='utf8'), ensure_ascii=False, separators=(',', ':'))
