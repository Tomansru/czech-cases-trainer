#!/usr/bin/env python3
"""Step 3. Split the candidates that have no translation yet into batch files for the model.

usage: python3 -I 03_batches.py WORK_DIR [BATCH_SIZE]
  reads WORK_DIR/candidates.jsonl and translations/*.out.jsonl,
  writes translations/batch_NN.in.jsonl for the keys still missing.
Each batch is then handed to a model (see README) which writes translations/batch_NN.out.jsonl
with lines {"key": "lemma|gender", "ru": "...", "tags": [...], "flag": "ok"|"drop"}.
"""
import json, sys, os, glob
WORK = sys.argv[1]
SIZE = int(sys.argv[2]) if len(sys.argv) > 2 else 275
TR = os.path.join(os.path.dirname(os.path.abspath(__file__)), 'translations')
done = set()
for fn in glob.glob(os.path.join(TR, '*.out.jsonl')):
    for line in open(fn, encoding='utf8'):
        line = line.strip()
        if line:
            try:
                done.add(json.loads(line)['key'])
            except Exception:
                pass
todo = []
for line in open(os.path.join(WORK, 'candidates.jsonl'), encoding='utf8'):
    c = json.loads(line)
    key = f"{c['lemma']}|{c['gender']}"
    if key in done:
        continue
    ru = []
    for x in c['ru_cs'] + c['ru_wikt']:
        if x not in ru:
            ru.append(x)
    todo.append({'key': key, 'gender': c['gender'], 'en': [g[:90] for g in c['en'][:3]], 'ru_hint': ru[:4], 'cs': [g[:90] for g in c['cs'][:1]]})
existing = glob.glob(os.path.join(TR, 'batch_*.in.jsonl'))
start = 1 + max([int(os.path.basename(f)[6:9]) for f in existing] or [0])
n = 0
for i in range(0, len(todo), SIZE):
    fn = os.path.join(TR, 'batch_%03d.in.jsonl' % (start + n))
    with open(fn, 'w', encoding='utf8') as f:
        for t in todo[i:i + SIZE]:
            f.write(json.dumps(t, ensure_ascii=False) + '\n')
    n += 1
print('todo', len(todo), 'batches', n, 'first', start)
