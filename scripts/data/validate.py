#!/usr/bin/env python3
"""Validate public/data/nouns.json: schema, ids, cells, alphabet, pattern conformity, reference paradigms.

usage: python3 -I validate.py [NOUNS_JSON]     (exit code 1 on any error)
"""
import json, sys, os, re, collections
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from vzory import VZORY, GENDER_OF, classify, analyse
PATH = sys.argv[1] if len(sys.argv) > 1 else os.path.join(HERE, '..', '..', 'public', 'data', 'nouns.json')
TAGS = set("person profession family animal food drink building place geo room furniture object tool vehicle clothing "
           "body nature time abstract event document institution material name".split())
CZ = re.compile(r"^[a-záčďéěíňóřšťúůýžA-ZÁČĎÉĚÍŇÓŘŠŤÚŮÝŽ]+$")
RU = re.compile(r"^[А-Яа-яЁё ,()\-]+$")

# reference paradigms written from grammar knowledge (first variant per cell must match; listed variants must be present)
REF = {
 'pán': "pán pána pánovi/pánu pána pane pánovi/pánu pánem | páni/pánové pánů pánům pány páni/pánové pánech pány",
 'hrad': "hrad hradu hradu hrad hrade hradě/hradu hradem | hrady hradů hradům hrady hrady hradech hrady",
 'muž': "muž muže mužovi/muži muže muži mužovi/muži mužem | muži/mužové mužů mužům muže muži/mužové mužích muži",
 'stroj': "stroj stroje stroji stroj stroji stroji strojem | stroje strojů strojům stroje stroje strojích stroji",
 'předseda': "předseda předsedy předsedovi předsedu předsedo předsedovi předsedou | předsedové předsedů předsedům předsedy předsedové předsedech předsedy",
 'soudce': "soudce soudce soudci/soudcovi soudce soudce soudci/soudcovi soudcem | soudci/soudcové soudců soudcům soudce soudci/soudcové soudcích soudci",
 'žena': "žena ženy ženě ženu ženo ženě ženou | ženy žen ženám ženy ženy ženách ženami",
 'růže': "růže růže růži růži růže růži růží | růže růží růžím růže růže růžích růžemi",
 'píseň': "píseň písně písni píseň písni písni písní | písně písní písním písně písně písních písněmi",
 'kost': "kost kosti kosti kost kosti kosti kostí | kosti kostí kostem kosti kosti kostech kostmi",
 'město': "město města městu město město městě/městu městem | města měst městům města města městech městy",
 'moře': "moře moře moři moře moře moři mořem | moře moří mořím moře moře mořích moři",
 'kuře': "kuře kuřete kuřeti kuře kuře kuřeti kuřetem | kuřata kuřat kuřatům kuřata kuřata kuřatech kuřaty",
 'stavení': "stavení stavení stavení stavení stavení stavení stavením | stavení stavení stavením stavení stavení staveních staveními",
 'pes': "pes psa psovi/psu psa pse psovi/psu psem | psi/psové psů psům psy psi/psové psech psy",
 'otec': "otec otce otcovi/otci otce otče otcovi/otci otcem | otcové/otci otců otcům otce otcové/otci otcích otci",
 'Praha': "Praha Prahy Praze Prahu Praho Praze Prahou |",
 'kluk': "kluk kluka klukovi/kluku kluka kluku klukovi/kluku klukem | kluci kluků klukům kluky kluci klucích kluky",
 'dům': "dům domu domu dům dome domě/domu domem | domy domů domům domy domy domech domy",
 'stůl': "stůl stolu stolu stůl stole stole/stolu stolem | stoly stolů stolům stoly stoly stolech stoly",
 'ruka': "ruka ruky ruce ruku ruko ruce rukou | ruce rukou rukám ruce ruce rukou/rukách rukama",
 'kniha': "kniha knihy knize knihu kniho knize knihou | knihy knih knihám knihy knihy knihách knihami",
 'škola': "škola školy škole školu školo škole školou | školy škol školám školy školy školách školami",
 'učitel': "učitel učitele učitelovi/učiteli učitele učiteli učitelovi/učiteli učitelem | učitelé učitelů učitelům učitele učitelé učitelích učiteli",
 'student': "student studenta studentovi/studentu studenta studente studentovi/studentu studentem | studenti studentů studentům studenty studenti studentech studenty",
 'auto': "auto auta autu auto auto autě/autu autem | auta aut autům auta auta autech auty",
 'nádraží': "nádraží nádraží nádraží nádraží nádraží nádraží nádražím | nádraží nádraží nádražím nádraží nádraží nádražích nádražími",
 'náměstí': "náměstí náměstí náměstí náměstí náměstí náměstí náměstím | náměstí náměstí náměstím náměstí náměstí náměstích náměstími",
 'ulice': "ulice ulice ulici ulici ulice ulici ulicí | ulice ulic ulicím ulice ulice ulicích ulicemi",
 'pivo': "pivo piva pivu pivo pivo pivě/pivu pivem | piva piv pivům piva piva pivech pivy",
}
SETS = set(json.load(open(os.path.join(HERE, 'sets.json'), encoding='utf8'))['sets'])
errors, warns = [], []
data = json.load(open(PATH, encoding='utf8'))
ids = collections.Counter(x['id'].lower() for x in data)
bylemma = collections.defaultdict(list)
for x in data:
    e = lambda m: errors.append(f"{x.get('id')}: {m}")
    for k in ('id', 'lemma', 'gender', 'vzor', 'forms', 'ru', 'tags', 'rank', 'irregular'):
        if k not in x: e(f"missing {k}")
    if set(x) - {'id', 'lemma', 'gender', 'vzor', 'forms', 'ru', 'tags', 'rank', 'irregular', 'alt', 'only', 'locPrep', 'tier', 'sets'}: e('unknown field')
    if ids[x['id'].lower()] > 1: e('duplicate id')
    if x['gender'] not in ('ma', 'mi', 'f', 'n'): e('gender')
    if x['vzor'] not in VZORY: e('vzor')
    elif GENDER_OF[x['vzor']] != x['gender']: e('vzor/gender mismatch')
    if not (1 <= len(x['tags']) <= 3) or not set(x['tags']) <= TAGS: e(f"tags {x['tags']}")
    if not x['ru'] or not RU.match(x['ru']): e(f"ru {x['ru']!r}")
    if not isinstance(x['irregular'], bool) or not isinstance(x['rank'], int): e('types')
    if x.get('only') not in (None, 'sg', 'pl'): e('only')
    if x.get('tier') not in (1, 2, 3): e('tier')
    if 'sets' in x and (not isinstance(x['sets'], list) or not 1 <= len(x['sets']) <= 4 or len(set(x['sets'])) != len(x['sets']) or not set(x['sets']) <= SETS): e(f"sets {x['sets']}")
    if x.get('locPrep') not in (None, 'v', 'na'): e('locPrep')
    f = x['forms']
    for n in ('sg', 'pl'):
        if len(f[n]) != 7: e(f'{n} cells'); continue
        empty_ok = x.get('only') and x['only'] != n
        for i, cell in enumerate(f[n]):
            if not cell:
                if not empty_ok: e(f'empty cell {n}{i+1}')
                continue
            if len(set(cell)) != len(cell): e(f'duplicate variants {n}{i+1}')
            for v in cell:
                if not v or not CZ.match(v): e(f'bad form {v!r}')
                elif v[0].isupper() != x['lemma'][0].isupper(): e(f'case of {v!r}')
    nomcell = f['pl'][0] if x.get('only') == 'pl' else f['sg'][0]
    if x['lemma'] not in nomcell: e('lemma not in nominative cell')
    # pattern conformity
    v, stem = classify(x['lemma'], x['gender'], f, x.get('only') if x.get('only') == 'pl' else None)
    if v:
        mism, alt, _ = analyse(x['lemma'], x['vzor'], stem if v == x['vzor'] else stem, f, x.get('only'))
        if v == x['vzor'] and mism >= 2 and not x['irregular']:
            e(f'{mism} cells off-pattern but not flagged irregular')
    bylemma[x['lemma']].append(x)
ranks = sorted(x['rank'] for x in data)
if ranks != list(range(1, len(data) + 1)): errors.append('ranks are not 1..N')
for w, ref in REF.items():
    xs = bylemma.get(w)
    if not xs: errors.append(f'reference word missing: {w}'); continue
    x = xs[0]
    sg, pl = [p.split() for p in ref.split('|')]
    for n, cells in (('sg', sg), ('pl', pl)):
        for i, c in enumerate(cells):
            want = c.split('/')
            got = x['forms'][n][i]
            if set(want) != set(got) or want[0] != got[0]:
                errors.append(f'reference {w} {n}{i+1}: want {want} got {got}')
for v in VZORY:
    if not any(x['lemma'] == v and x['vzor'] == v and not x['irregular'] for x in data):
        errors.append(f'model word {v} missing or misclassified')

print('entries', len(data), 'size', os.path.getsize(PATH))
print('vzor  ', dict(collections.Counter(x['vzor'] for x in data).most_common()))
print('gender', dict(collections.Counter(x['gender'] for x in data).most_common()))
print('irregular', sum(x['irregular'] for x in data), 'alt', sum(1 for x in data if x.get('alt')),
      'only', dict(collections.Counter(x.get('only') for x in data if x.get('only'))),
      'locPrep', dict(collections.Counter(x.get('locPrep') for x in data if x.get('locPrep'))))
print('with variants', sum(1 for x in data if any(len(c) > 1 for n in x['forms'] for c in x['forms'][n])))
print('tags  ', dict(collections.Counter(t for x in data for t in x['tags']).most_common()))
print('tier  ', dict(sorted(collections.Counter(x['tier'] for x in data).items())))
print('sets  ', len(SETS), 'classes; words with sets', sum(1 for x in data if x.get('sets')))
print('ERRORS', len(errors))
for m in errors[:60]: print('  ', m)
sys.exit(1 if errors else 0)
