#!/usr/bin/env python3
"""Step 2. Merge the three sources per (lemma, gender), attach frequency, classify into
vzory, check paradigms against the pattern, select the candidate list.

usage: python3 -I 02_candidates.py WORK_DIR FREQ_FILE
  reads  WORK_DIR/raw_nouns.jsonl, WORK_DIR/nonnoun_forms.txt (step 1), manual/selection.json, manual/words.json
  writes intermediate/candidates.jsonl.gz (read by steps 3 and 4) and WORK_DIR/rejected.tsv
Words listed in manual/words.json are not taken from the dumps at all.
"""
import json, sys, os, re, gzip, glob, collections, statistics
HERE = os.path.dirname(os.path.abspath(__file__))
sys.path.insert(0, HERE)
from vzory import classify, analyse, conforms, VZORY
import manual

WORK, FREQ = sys.argv[1], sys.argv[2]

GEO = set("""Praha Brno Ostrava Plzeň Olomouc Liberec Česko Morava Slezsko Evropa Asie Afrika Amerika Austrálie
Německo Rakousko Slovensko Polsko Rusko Ukrajina Francie Itálie Španělsko Anglie Británie Čína Japonsko Indie
Kanada Maďarsko Řecko Turecko Švýcarsko Švédsko Norsko Finsko Dánsko Nizozemsko Belgie Portugalsko Chorvatsko
Vídeň Berlín Paříž Londýn Moskva Řím Varšava Bratislava Budapešť Kyjev Vltava Labe Dunaj Egypt Izrael Mexiko
Brazílie Irsko Skotsko Bulharsko Rumunsko Srbsko Slovinsko Mnichov Amsterdam Madrid Benátky Alpy Krkonoše
Šumava Karlovy Pardubice Budějovice Tatry Čechy Athény Drážďany Lipsko Krakov Petrohrad Bělorusko Litva
Island Korea Vietnam Argentina Sibiř Balkán Rýn Odra
Albánie Alžírsko Austrálie Belgie Bělorusko Bosna Chile Dánsko Estonsko Gruzie Holandsko Írán Irák Kuba Lotyšsko
Lucembursko Makedonie Maroko Nový_Zéland Peru Saúdská_Arábie Singapur Thajsko Tunisko Ukrajina Uruguay Venezuela
Kolumbie Slovinsko Kypr Malta Lichtenštejnsko Monako Jižní_Afrika Nigérie Keňa Etiopie Pákistán Afghánistán Sýrie
Libanon Jordánsko Filipíny Indonésie Malajsie Mongolsko Nepál Tibet Antarktida Arktida Karpaty Jeseníky Beskydy
Ženeva Curych Bern Milán Neapol Florencie Verona Turín Janov Barcelona Valencie Sevilla Lisabon Porto Dublin Edinburgh
Oslo Stockholm Helsinky Kodaň Brusel Antverpy Haag Rotterdam Hamburk Frankfurt Kolín Düsseldorf Stuttgart Norimberk
Salcburk Innsbruck Štýrsko Tyrolsko Krakov Gdaňsk Vratislav Poznaň Lvov Minsk Riga Tallinn Vilnius Sofie Bukurešť Bělehrad
Záhřeb Lublaň Sarajevo Atény Istanbul Ankara Káhira Jeruzalém Teherán Dillí Bombaj Peking Šanghaj Tokio Soul Sydney
Melbourne Toronto Montreal Vancouver Chicago Boston Washington Texas Florida Kalifornie Havaj Alaska Kyjev Oděsa
Karlštejn Kroměříž Zlín Jihlava Třebíč Hradec Opava Havířov Karviná Kladno Most Teplice Děčín Chomutov Cheb Mělník
Tábor Písek Prachatice Klatovy Domažlice Znojmo Mikulov Břeclav Hodonín Přerov Prostějov Šumperk Frýdek Třinec
Vysočina Haná Valašsko Podkrkonoší Povltaví Pálava Lipno Orlice Sázava Berounka Ohře Svratka Dyje Opava Morava
Vesmír Země""".split())
NATION = set("""Čech Češka Moravan Moravanka Slezan Slezanka Slovák Slovenka Polák Polka Němec Němka Rus Ruska Ukrajinec Ukrajinka
Američan Američanka Angličan Angličanka Brit Britka Skot Skotka Ir Irka Francouz Francouzka Ital Italka Španěl Španělka
Portugalec Portugalka Rakušan Rakušanka Švýcar Švýcarka Maďar Maďarka Rumun Rumunka Bulhar Bulharka Srb Srbka Chorvat
Chorvatka Slovinec Slovinka Řek Řekyně Turek Turkyně Číňan Číňanka Japonec Japonka Ind Indka Kanaďan Kanaďanka Belgičan
Belgičanka Holanďan Holanďanka Nizozemec Nizozemka Dán Dánka Švéd Švédka Nor Norka Fin Finka Litevec Litevka Lotyš Lotyška
Ital Arab Arabka Žid Židovka Vietnamec Vietnamka Mexičan Mexičanka Brazilec Brazilka Australan Australanka Egypťan Egypťanka
Izraelec Izraelka Korejec Korejka Pražan Pražanka Brňan Brňanka Ostravan Ostravanka Plzeňan Plzeňanka Evropan Evropanka
Asiat Asiatka Afričan Afričanka""".split())
CAL = {'Vánoce', 'Velikonoce'}
VERBAL_MAX = 800
BAD = {'vulgar', 'archaic', 'obsolete', 'dialectal', 'slang', 'derogatory', 'offensive', 'slur', 'dated', 'rare',
       'abbreviation', 'initialism', 'misspelling', 'Old-Cezch', 'outdated', 'pejorative', 'zhruběle', 'nonstandard',
       'criminal-slang', 'brněnský hantec', 'v chodském nářečí', 'okazionalismus', 'uncommon', 'childish', 'alt-of',
       'řidčeji', 'dříve', 'Moravia', 'regional', 'poetic', 'literary', 'lidově'}

BAD_ORTHO = re.compile(r'[^bpvfmdtn]ě', re.I)

# ---------- frequency
freq = {}
for line in open(FREQ, encoding='utf8'):
    p = line.split()
    if len(p) == 2:
        freq[p[0]] = int(p[1])

nonnoun = set(open(os.path.join(WORK, 'nonnoun_forms.txt'), encoding='utf8').read().split('\n'))

# ---------- group
groups = collections.defaultdict(lambda: collections.defaultdict(list))
for line in open(os.path.join(WORK, 'raw_nouns.jsonl'), encoding='utf8'):
    r = json.loads(line)
    if not r['g']:
        continue
    groups[(r['word'], r['g'][0])][r['src']].append(r)

rejected = collections.Counter()
rej_log = open(os.path.join(WORK, 'rejected.tsv'), 'w', encoding='utf8')


def reject(key, why):
    rejected[why] += 1
    rej_log.write(f"{key[0]}\t{key[1]}\t{why}\n")


def full(t, only=None):
    nums = [only] if only else ['sg', 'pl']
    return all(t[n][i] for n in nums for i in range(7))


HARD_BAD = {'vulgar', 'offensive', 'slur', 'derogatory', 'pejorative', 'zhruběle', 'abbreviation', 'initialism', 'misspelling'}


def first_bad(recs, bad):
    """every homonym of the word in these records has a marked (vulgar/archaic/...) primary sense"""
    return bool(recs) and all(set((r.get('labels') or [[]])[0]) & bad for r in recs)


cands = []
for key, bysrc in groups.items():
    word, g = key
    if ' ' in word or '-' in word or len(word) < 2:
        continue
    proper = word[0].isupper()
    nation = word in NATION
    if proper and not nation and word not in CAL and (word not in GEO or g == 'ma'):
        rejected['proper'] += 1
        continue
    if not proper and any(r.get('proper') for rs in bysrc.values() for r in rs) and not any(not r.get('proper') for rs in bysrc.values() for r in rs):
        reject(key, 'proper'); continue
    recs = [r for s in ('cs', 'en', 'ru') for r in bysrc.get(s, [])]
    if any(r.get('indecl') for r in recs):
        reject(key, 'indeclinable'); continue
    if any(r.get('adj') for r in recs):
        reject(key, 'adjectival'); continue
    if 'cs' not in bysrc and 'en' not in bysrc:
        reject(key, 'ru-only'); continue
    if (first_bad(bysrc.get('en', []), HARD_BAD) or first_bad(bysrc.get('cs', []), HARD_BAD)
            or first_bad(bysrc.get('en', []) + bysrc.get('cs', []), BAD)):
        reject(key, 'label (vulgar/archaic/dialectal/slang/rare...)'); continue
    only = None
    onl = [r.get('only') for r in recs if r['src'] in ('cs', 'en')]
    tabs = [r['forms'] for r in recs if r['src'] in ('cs', 'en')]
    if 'pl' in onl and not any(full(t, 'sg') and (word in t['sg'][0]) and len({v for c in t['sg'] for v in c}) > 1 for t in tabs):
        only = 'pl'
    elif proper and not nation and word not in CAL:
        only = 'sg'
    elif word in CAL:
        only = 'pl'
    # --- merge tables: variants in order cs, en, ru; remember supporting sources
    merged = {'sg': [[] for _ in range(7)], 'pl': [[] for _ in range(7)]}
    support = collections.defaultdict(set)
    nsrc_tables = 0
    for s in ('cs', 'en', 'ru'):
        had = False
        for r in bysrc.get(s, []):
            t = r['forms']
            if not (full(t) or (only and full(t, only)) or full(t, 'sg') or full(t, 'pl')):
                continue
            had = True
            for n in ('sg', 'pl'):
                for i in range(7):
                    for v in t[n][i]:
                        v = v if proper else v.lower()
                        if v not in merged[n][i]:
                            merged[n][i].append(v)
                        support[(n, i, v)].add(s)
        nsrc_tables += had
    if nsrc_tables == 0:
        reject(key, 'no paradigm table'); continue
    if only == 'pl' and full(merged, 'pl'):
        merged['sg'] = [[] for _ in range(7)]
    elif not full(merged):
        if full(merged, 'pl') and not any(merged['sg']):
            only = 'pl'
        elif full(merged, 'sg') and not any(merged['pl']):
            only = 'sg'
        else:
            reject(key, 'incomplete paradigm'); continue
    if only == 'pl' and any(merged['sg']):
        # plural-only lemma: ignore any stray singular cells
        merged['sg'] = [[] for _ in range(7)]
    if only != 'pl' and merged['sg'][0] and word not in merged['sg'][0] and word.lower() not in merged['sg'][0]:
        reject(key, 'nom sg != lemma'); continue
    if only == 'pl' and word not in merged['pl'][0] and word.lower() not in merged['pl'][0]:
        reject(key, 'nom pl != lemma (pl. tantum)'); continue
    allforms = {v for n in merged for c in merged[n] for v in c}
    if len(allforms) == 1:
        reject(key, 'indeclinable'); continue
    vzor, stem = classify(word, g, merged, only)
    if not vzor:
        reject(key, 'no vzor (adjectival/foreign ending)'); continue
    # --- per cell: weed out doubtful variants (only when at least one good variant stays)
    lw = word.lower()
    strict = vzor not in ('kost', 'píseň')
    for n in ('sg', 'pl'):
        for i in range(7):
            cell = merged[n][i]
            if len(cell) < 2:
                continue
            cell = [v for v in cell if not BAD_ORTHO.search(v)] or cell
            ok = [v for v in cell if conforms(v, vzor, n, i, stem, lw)[0]]
            if ok:
                # off-pattern variants: dropped (for the mixed kost/píseň nouns kept if two sources agree)
                cell = [v for v in cell if v in ok or (not strict and len(support[(n, i, v)]) >= 2)]
            if nsrc_tables >= 2 and len(cell) > 1:
                # variant given by a single source and never seen in the corpus -> drop
                good = [v for v in cell if len(support[(n, i, v)]) >= 2 or freq.get(v.lower(), 0) > 0]
                cell = good or cell[:1]
            merged[n][i] = cell
    if sum(1 for n in merged for c in merged[n] if len(c) >= 3) >= 3:
        reject(key, 'unstable paradigm (3+ variants in 3+ cells)'); continue
    # preferred order of doublets for animate masculines
    for i in (2, 5):
        cell = merged['sg'][i]
        if len(cell) > 1 and vzor == 'pán':
            cell.sort(key=lambda v: not v.endswith('ovi'))
        if len(cell) > 1 and vzor in ('muž', 'soudce'):
            cell.sort(key=lambda v: v.endswith('ovi'))
    mism, alt, cells = analyse(word, vzor, stem, merged, only)
    special_stem = stem != (lw[:-len({'předseda': 'a', 'soudce': 'e', 'žena': 'a', 'růže': 'e', 'město': 'o', 'moře': 'e', 'kuře': 'e', 'stavení': 'í'}.get(vzor, ''))] if vzor in ('předseda', 'soudce', 'žena', 'růže', 'město', 'moře', 'kuře', 'stavení') else lw) and only != 'pl'
    # --- frequency score: sum of form counts, each capped at 4x the median nonzero form count
    fl = sorted({v.lower() for v in allforms})
    clean_c = [freq.get(v, 0) for v in fl if v not in nonnoun]
    homo_c = [freq.get(v, 0) for v in fl if v in nonnoun]
    nz = [c for c in clean_c if c]
    score = 0
    if nz:
        med = statistics.median(nz)
        cap = 8 * med if len(fl) >= 6 else max(nz)
        # forms that are also verbs/adjectives/... count at most as much as a typical unambiguous form
        # the lemma form itself is not capped by the median of the other forms (práce, podzim, pondělí have a dominant Nom)
        lem_c = freq.get(lw, 0)
        lem_cap = cap * 40 if lw not in nonnoun else cap * 4
        score = int(sum(min(freq.get(f_, 0), cap) for f_ in fl if f_ not in nonnoun and f_ != lw) + sum(min(c, med) for c in homo_c)
                    + (min(lem_c, lem_cap) if lw not in nonnoun else min(lem_c, lem_cap)))
        if lw in nonnoun:
            score = max(score, lem_c // 3)  # homograph lemma (pomoc, pondělí, zdraví): trust the lemma count partly
        if len(nz) < max(2, len(clean_c) // 3):
            score = score // 4  # hardly any form attested
    verbal = (vzor == 'stavení' and lw.endswith(('ní', 'tí'))) and (any(r.get('verbal') for r in recs) or any('noun-from-verb' in l for r in recs for l in (r.get('labels') or [])))
    gl_en = [x for r in bysrc.get('en', []) for x in r['gl']][:4]
    gl_ru = [x for r in bysrc.get('ru', []) for x in r['gl']][:3]
    gl_cs = [x for r in bysrc.get('cs', []) for x in r['gl']][:2]
    tr_ru = [x for r in bysrc.get('cs', []) for x in r.get('ru', [])][:5]
    cands.append({'lemma': word, 'gender': g, 'vzor': vzor, 'forms': merged, 'only': only, 'mism': mism, 'alt': alt,
                  'special_stem': special_stem, 'score': score, 'verbal': verbal, 'nsrc': nsrc_tables,
                  'srcs': [s for s in ('cs', 'en', 'ru') if s in bysrc],
                  'en': gl_en, 'ru_wikt': gl_ru, 'cs': gl_cs, 'ru_cs': tr_ru, 'geo': proper and not nation and word not in CAL, 'nation': nation})

# ---------- irregular flag / exclusion
cands.sort(key=lambda c: (-c['score'], -c['nsrc'], c['lemma'], c['gender']))
# same lemma listed under two genders with an identical table (dítě n/f, ...) -> keep the better attested one
seen_tables = {}
uniq = []
SEL = manual.selection()
MANUAL_KEYS = {f"{w['lemma']}|{w['gender']}" for w in manual.words()}
MANUAL_LEMMAS = {w['lemma'] for w in manual.words()}
for c in sorted(cands, key=lambda c: (f"{c['lemma']}|{c['gender']}" not in MANUAL_KEYS, -c['nsrc'], -len(c['srcs']))):
    k = (c['lemma'], json.dumps(c['forms'], sort_keys=True))
    if k in seen_tables:
        reject((c['lemma'], c['gender']), 'duplicate of same lemma with other gender'); continue
    seen_tables[k] = 1
    uniq.append(c)
# --- homonyms: one lemma under several genders. Keep the dominant one (plus a short whitelist of pairs).
bylemma = collections.defaultdict(list)
for c in uniq:
    if f"{c['lemma']}|{c['gender']}" in SEL['drop']:
        reject((c['lemma'], c['gender']), 'manual drop'); continue
    bylemma[c['lemma']].append(c)
uniq = []
for lemma, cs_ in bylemma.items():
    if len(cs_) == 1 or lemma in SEL['keep_both_genders']:
        uniq += cs_; continue
    gs = {c['gender']: c for c in cs_}
    best = None
    forced = [c for c in cs_ if f"{lemma}|{c['gender']}" in MANUAL_KEYS]
    if forced:
        best = forced[0]
    elif 'f' in gs and gs['f']['vzor'] == 'žena':
        best = gs['f']
    elif 'ma' in gs and 'mi' in gs:
        ma, mi = gs['ma'], gs['mi']
        mif = {v for n in mi['forms'] for cell in mi['forms'][n] for v in cell}
        uniq_ma = sum(freq.get(v, 0) for n in ma['forms'] for cell in ma['forms'][n] for v in set(cell) if v not in mif and v not in nonnoun)
        best = ma if (uniq_ma >= 0.01 * max(ma['score'], 1) and uniq_ma >= 5) else mi
        if not (best['en'] or best['ru_cs'] or best['ru_wikt']):
            other = mi if best is ma else ma
            if other['en'] or other['ru_cs'] or other['ru_wikt']:
                best = other
    else:
        best = max(cs_, key=lambda c: (bool(c['en'] or c['ru_cs']), c['nsrc'], c['score']))
    for c in cs_:
        if c is best:
            uniq.append(c)
        else:
            reject((lemma, c['gender']), 'secondary homonym (other gender)')
pl_noms = {v for c in uniq if c['only'] != 'pl' for v in c['forms']['pl'][0]}
cands = []
for c in uniq:
    if c['only'] == 'pl' and c['lemma'] in pl_noms and c['lemma'] not in SEL['plural_only_keep']:
        reject((c['lemma'], c['gender']), 'plural-only entry duplicating plural of another lemma'); continue
    cands.append(c)
cands.sort(key=lambda c: (-c['score'], -c['nsrc'], c['lemma'], c['gender']))
out = []
vcount = collections.Counter()
nverbal = npl = 0
MODELS = {'pán', 'muž', 'předseda', 'soudce', 'hrad', 'stroj', 'žena', 'růže', 'píseň', 'kost', 'město', 'moře', 'kuře', 'stavení'}
for c in cands:
    key = (c['lemma'], c['gender'])
    if c['lemma'] in MANUAL_LEMMAS:
        reject(key, 'hand-made word (manual/words.json)'); continue
    irr = c['mism'] >= 2 or c['special_stem']
    c['irregular'] = irr
    if c['lemma'] in MODELS and c['mism'] == 0:
        c['model'] = True
        out.append(c); vcount[c['vzor']] += 1
        continue
    if c['mism'] == 1 and c['score'] < 1500:
        reject(key, 'one cell does not fit vzor (likely source typo) and word is rare'); continue
    if c['mism'] >= 2 and c['score'] < 3000 and not c['special_stem']:
        reject(key, 'paradigm does not fit vzor and word is rare'); continue
    if c['mism'] >= 6 and c['score'] < 60000 and not c['special_stem']:
        reject(key, 'paradigm does not fit vzor'); continue
    if c['geo'] and c['only'] == 'pl' and c['mism']:
        reject(key, 'plural-only place name with off-pattern paradigm'); continue
    if c['geo'] and c['only'] != 'pl':
        c['only'] = 'sg'
        c['forms']['pl'] = [[] for _ in range(7)]  # plural of place names is not drilled
    if c['only'] == 'pl':
        if c['lemma'] not in SEL['plural_only_keep'] and not c['geo']:
            reject(key, 'plurale tantum (not in keep-list)'); continue
        npl += 1
    if c['only'] == 'sg' and not c['geo']:
        if c['lemma'] not in SEL['singular_only_keep']:
            reject(key, 'singulare tantum (not in keep-list)'); continue
    if c['verbal'] or (c['vzor'] == 'stavení' and c['lemma'].endswith(('ání', 'ení', 'ění', 'ování', 'nutí', 'ití', 'ětí', 'ytí'))):
        if nverbal >= VERBAL_MAX and c['lemma'] != 'stavení':
            reject(key, 'verbal noun beyond top %d' % VERBAL_MAX); continue
        nverbal += 1
    out.append(c)
    vcount[c['vzor']] += 1

# ---------- selection for translation: frequent words + top-up of rare patterns
MIN_SCORE, TOPUP = 150, 110
INCLUDE = set(SEL['include'])
DONE = set()  # words that already have model output are always kept
for fn_ in glob.glob(os.path.join(HERE, 'translations', '*.out.jsonl')):
    for ln_ in open(fn_, encoding='utf8'):
        if ln_.strip():
            DONE.add(json.loads(ln_)['key'])
sel, per = [], collections.Counter()
for c in out:
    forced = c.get('model') or c['geo'] or c['only'] or c['lemma'] in INCLUDE or c.get('nation') or f"{c['lemma']}|{c['gender']}" in DONE
    if forced or c['score'] >= MIN_SCORE or (c['score'] > 0 and per[c['vzor']] < TOPUP):
        sel.append(c); per[c['vzor']] += 1
print('selected for translation', len(sel), dict(per))
KEEP_FIELDS = ('lemma', 'gender', 'vzor', 'forms', 'only', 'alt', 'irregular', 'score', 'geo', 'model',  # step 4
               'en', 'ru_wikt', 'cs', 'ru_cs')                                                          # hints for step 3
os.makedirs(os.path.join(HERE, 'intermediate'), exist_ok=True)
with open(os.path.join(HERE, 'intermediate', 'candidates.jsonl.gz'), 'wb') as raw:
    with gzip.GzipFile(filename='', mode='wb', fileobj=raw, compresslevel=9, mtime=0) as gz:  # deterministic bytes
        for c in sel:
            gz.write((json.dumps({k: c[k] for k in KEEP_FIELDS if k in c}, ensure_ascii=False, separators=(',', ':')) + '\n').encode('utf8'))
print('candidates', len(out), 'with score>0:', sum(1 for c in out if c['score'] > 0))
for v in VZORY:
    sc = sorted((c['score'] for c in out if c['vzor'] == v), reverse=True)
    print(f"{v:9} total {len(sc):5}  score>0 {sum(1 for s in sc if s>0):5} >=300 {sum(1 for s in sc if s>=300):5} >=1000 {sum(1 for s in sc if s>=1000):5} >=3000 {sum(1 for s in sc if s>=3000):5}")
print('mism', collections.Counter(c['mism'] for c in out).most_common())
print('rejected', rejected.most_common())
