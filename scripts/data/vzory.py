"""Czech noun declension patterns (vzory): ending tables + classification + conformity check."""
import re

VZORY = ['pán', 'muž', 'předseda', 'soudce', 'hrad', 'stroj', 'žena', 'růže', 'píseň', 'kost',
         'město', 'moře', 'kuře', 'stavení']
GENDER_OF = {'pán': 'ma', 'muž': 'ma', 'předseda': 'ma', 'soudce': 'ma', 'hrad': 'mi', 'stroj': 'mi',
             'žena': 'f', 'růže': 'f', 'píseň': 'f', 'kost': 'f', 'město': 'n', 'moře': 'n', 'kuře': 'n',
             'stavení': 'n'}

# allowed endings per cell, order Nom Gen Dat Acc Voc Loc Ins; '0' = zero ending; ě is treated as e
_T = {
    'pán':      ('',  ['0', 'a', 'u ovi', 'a', 'e u', 'u ovi', 'em'], ['i ové é', 'ů', 'ům', 'y', 'i ové é', 'ech ích', 'y']),
    'muž':      ('',  ['0', 'e', 'i ovi', 'e', 'i', 'i ovi', 'em'], ['i ové é', 'ů', 'ům', 'e', 'i ové é', 'ích', 'i']),
    'předseda': ('a', ['a', 'y', 'ovi', 'u', 'o', 'ovi', 'ou'], ['ové é', 'ů', 'ům', 'y', 'ové é', 'ech ích', 'y']),
    'soudce':   ('e', ['e', 'e', 'i ovi', 'e', 'e', 'i ovi', 'em'], ['i ové', 'ů', 'ům', 'e', 'i ové', 'ích', 'i']),
    'hrad':     ('',  ['0', 'u a', 'u', '0', 'e u', 'u e', 'em'], ['y', 'ů', 'ům', 'y', 'y', 'ech ích ách', 'y']),
    'stroj':    ('',  ['0', 'e', 'i', '0', 'i', 'i', 'em'], ['e', 'ů', 'ům', 'e', 'e', 'ích', 'i']),
    'žena':     ('a', ['a', 'y', 'e', 'u', 'o', 'e', 'ou'], ['y', '0', 'ám', 'y', 'y', 'ách', 'ami']),
    'růže':     ('e', ['e', 'e', 'i', 'i', 'e', 'i', 'í'], ['e', 'í 0', 'ím', 'e', 'e', 'ích', 'emi']),
    'píseň':    ('',  ['0', 'e', 'i', '0', 'i', 'i', 'í'], ['e', 'í', 'ím', 'e', 'e', 'ích', 'emi']),
    'kost':     ('',  ['0', 'i', 'i', '0', 'i', 'i', 'í'], ['i', 'í', 'em', 'i', 'i', 'ech', 'mi']),
    'město':    ('o', ['o', 'a', 'u', 'o', 'o', 'e u', 'em'], ['a', '0', 'ům', 'a', 'a', 'ech ách', 'y']),
    'moře':     ('e', ['e', 'e', 'i', 'e', 'e', 'i', 'em'], ['e', 'í 0', 'ím', 'e', 'e', 'ích', 'i']),
    'kuře':     ('e', ['e', 'ete', 'eti', 'e', 'e', 'eti', 'etem'], ['ata', 'at', 'atům', 'ata', 'ata', 'atech', 'aty']),
    'stavení':  ('í', ['í', 'í', 'í', 'í', 'í', 'í', 'ím'], ['í', 'í', 'ím', 'í', 'í', 'ích', 'ími']),
}
ENDINGS = {v: {'nom': t[0], 'sg': [c.split() for c in t[1]], 'pl': [c.split() for c in t[2]]} for v, t in _T.items()}

VOWELS = 'aáeéěiíoóuúůyý'


def _n(s):
    """orthographic normalisation for stem comparison (ě~e, ď~d, ť~t, ň~n)."""
    return s.replace('ě', 'e').replace('ď', 'd').replace('ť', 't').replace('ň', 'n')


def classify(lemma, gender, forms, only=None):
    """-> (vzor, stem) or (None, None). `forms` = {'sg': [[..]x7], 'pl': [[..]x7]}."""
    w = lemma.lower()
    if only == 'pl':
        npl = (forms['pl'][0] or [''])[0].lower()
        last = _n(npl[-1:]) if npl else ''
        gpl = (forms['pl'][1] or [''])[0].lower()
        if gender == 'f':
            v = 'žena' if last == 'y' else ('kost' if last == 'i' else ('růže' if last == 'e' else None))
        elif gender == 'mi':
            v = 'hrad' if last == 'y' else ('stroj' if last == 'e' else None)
        elif gender == 'n':
            v = 'město' if last == 'a' else None
        else:
            v = None
        return (v, npl[:-1]) if v else (None, None)
    gen = _n((forms['sg'][1] or [''])[0].lower())
    last = w[-1]
    v = None
    stem = None
    if gender == 'ma':
        if last == 'a': v = 'předseda'
        elif last in 'eě': v = 'soudce'
        elif last not in VOWELS: v = 'muž' if gen.endswith('e') else 'pán'
    elif gender == 'mi':
        if last not in VOWELS:
            v = 'stroj' if gen.endswith('e') else 'hrad'
            if w.endswith(('us', 'os', 'es')) and len(w) > 4 and gen and not gen.startswith(_n(w)):
                stem = w[:-2]  # virus -> viru, kosmos -> kosmu
    elif gender == 'f':
        if last == 'a': v = 'žena'
        elif last in 'eě': v = 'růže'
        elif last not in VOWELS: v = 'kost' if gen.endswith('i') else 'píseň'
    elif gender == 'n':
        if last == 'o': v = 'město'
        elif last in 'eě': v = 'kuře' if gen.endswith('ete') else 'moře'
        elif last == 'í': v = 'stavení'
        elif w.endswith('um') and len(w) > 3:
            v, stem = 'město', w[:-2]  # centrum -> centra
        elif w.endswith('ma') and gen.endswith('matu'):
            v, stem = 'město', w + 't'  # téma -> tématu
    if not v:
        return None, None
    if stem is None:
        nom = ENDINGS[v]['nom']
        stem = w[:-len(nom)] if nom else w
    return v, stem


def _skel(s):
    return ''.join(c for c in _n(s) if c not in VOWELS)


def _zero_ok(rem, stem):
    """zero ending: bare stem, possibly with fleeting e / vowel length change (žen, matek, sil, much)."""
    return bool(rem) and rem[-1] not in VOWELS and _skel(rem) == _skel(stem) and abs(len(rem) - len(stem)) <= 1


def strip_ending(form, endings, stem=None):
    """longest matching allowed ending -> remainder (stem as realised in this form) or None."""
    f = form.lower()
    best = None
    for e in endings:
        if e == '0':
            r = f
            if stem is not None and not _zero_ok(r, stem):
                continue
        elif _n(f).endswith(e) and len(f) > len(e):
            r = f[:-len(e)]
        else:
            continue
        if best is None or len(r) < len(best):
            best = r
    return best


def _close(rem, stem):
    a, b = _n(rem), _n(stem)
    k = 0
    while k < min(len(a), len(b)) and (a[k] == b[k] or {a[k], b[k]} in ({'á', 'a'}, {'í', 'i'}, {'ů', 'o'}, {'é', 'e'}, {'ý', 'y'}, {'ú', 'u'}, {'í', 'e'})):
        k += 1
    return k >= max(1, min(len(a), len(b)) - 3) and abs(len(a) - len(b)) <= 2


def conforms(form, vzor, num, i, stem, lemma=''):
    """-> (ok, stem_changed)"""
    ends = list(ENDINGS[vzor][num][i])
    if vzor == 'muž' and num == 'sg' and i == 4 and lemma.endswith('ec'):
        ends = ['e']  # otec -> otče
    rem = strip_ending(form, ends, stem)
    if rem is None or not _close(rem, stem):
        return False, False
    return True, _n(rem) != _n(stem)


def analyse(lemma, vzor, stem, forms, only=None):
    """-> (n_mismatch_cells, alt, per-cell bool list) over the cells that exist."""
    mism, alt, cells = 0, False, []
    for num in ('sg', 'pl'):
        if only and only != num and not any(forms[num]):
            continue
        for i in range(7):
            ok_any = False
            for f in forms[num][i]:
                ok, ch = conforms(f, vzor, num, i, stem, lemma.lower())
                if ok:
                    ok_any = True
                    alt = alt or ch
            cells.append(ok_any)
            mism += not ok_any
    return mism, alt, cells
