#!/usr/bin/env python3
"""Step 3. Split the candidates that have no model translation yet into batch files for the model.

usage: python3 -I 03_batches.py OUT_DIR [BATCH_SIZE]
  reads intermediate/candidates.jsonl.gz and translations/batch_*.out.jsonl,
  writes OUT_DIR/batch_NNN.in.jsonl for the keys still missing (inputs are not kept in the repository).
Each batch is handed to a model with prompts/translate.txt, which answers with translations/batch_NNN.out.jsonl,
lines {"key": "lemma|gender", "ru": "...", "tags": [...], "flag": "ok"|"drop"}.
"""
import json, sys, os, glob, gzip
HERE = os.path.dirname(os.path.abspath(__file__))
OUT = sys.argv[1]
SIZE = int(sys.argv[2]) if len(sys.argv) > 2 else 275
TR = os.path.join(HERE, 'translations')
done = set()
for fn in glob.glob(os.path.join(TR, 'batch_*.out.jsonl')):
    for line in open(fn, encoding='utf8'):
        if line.strip():
            done.add(json.loads(line)['key'])
todo = []
with gzip.open(os.path.join(HERE, 'intermediate', 'candidates.jsonl.gz'), 'rt', encoding='utf8') as f:
    for line in f:
        c = json.loads(line)
        key = f"{c['lemma']}|{c['gender']}"
        if key in done:
            continue
        ru = []
        for x in c['ru_cs'] + c['ru_wikt']:
            if x not in ru:
                ru.append(x)
        todo.append({'key': key, 'gender': c['gender'], 'en': [g[:90] for g in c['en'][:3]], 'ru_hint': ru[:4], 'cs': [g[:90] for g in c['cs'][:1]]})
existing = glob.glob(os.path.join(TR, 'batch_*.out.jsonl'))
start = 1 + max([int(os.path.basename(f)[6:9]) for f in existing] or [0])
os.makedirs(OUT, exist_ok=True)
n = 0
for i in range(0, len(todo), SIZE):
    fn = os.path.join(OUT, 'batch_%03d.in.jsonl' % (start + n))
    with open(fn, 'w', encoding='utf8') as f:
        for t in todo[i:i + SIZE]:
            f.write(json.dumps(t, ensure_ascii=False) + '\n')
    n += 1
print('todo', len(todo), 'batches', n, 'first', start)
