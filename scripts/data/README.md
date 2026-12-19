# Data pipeline: `public/data/nouns.json`

Czech nouns with full declension paradigms, Russian translations and tags for the cases trainer.

## Sources and licences

| Source | Used for | Licence |
|---|---|---|
| [kaikki.org](https://kaikki.org) Wiktextract dump of **Czech Wiktionary** (`cswiktionary`, čeština) | paradigms (primary), gender, usage labels, Russian translation hints | CC BY-SA 4.0 / GFDL (Wiktionary) |
| kaikki.org extract of Czech entries from **English Wiktionary** | paradigms (second source), gender, English glosses, labels | CC BY-SA 4.0 / GFDL |
| kaikki.org extract of Czech entries from **Russian Wiktionary** | Russian gloss hints, third vote on forms | CC BY-SA 4.0 / GFDL |
| [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) `content/2018/cs/cs_full.txt` (OpenSubtitles 2018) | frequency -> `rank`, selection | data CC BY-SA 4.0 (code MIT) |
| Claude models (Haiku: translation + tags; Sonnet: review pass and `locPrep`) | `ru`, `tags`, `locPrep`, drop flags | - |

Because the forms come from Wiktionary, `nouns.json` is a derivative work under **CC BY-SA 4.0**
(attribution: Wiktionary contributors, via kaikki.org / Wiktextract by Tatu Ylonen).

## Pipeline

```
kaikki dumps + frequency list ──01──> raw_nouns.jsonl ──02──> intermediate/candidates.jsonl.gz ──┐
                                                                 (in the repository)           │
translations/*.out.jsonl (model output) + manual/*.json ──────────────────────────────────────04──> public/data/nouns.json
```

| Step | Script | Input | Output |
|---|---|---|---|
| 1 | `01_extract.py` | raw dumps | `raw_nouns.jsonl`, `nonnoun_forms.txt` (work dir, not stored) |
| 2 | `02_candidates.py` | step 1 + frequency list + `manual/selection.json`, `manual/words.json` | `intermediate/candidates.jsonl.gz` |
| 3 | `03_batches.py` | `intermediate/candidates.jsonl.gz` + `translations/` | batch files for the model (only for words without a translation) |
| 4 | `04_build.py` | `intermediate/`, `translations/`, `manual/` | `public/data/nouns.json` |

### Build from the repository (no dumps, deterministic)

```sh
python3 -I scripts/data/04_build.py        # rewrites public/data/nouns.json
python3 -I scripts/data/validate.py        # must print ERRORS 0
```

The result is byte-identical for identical repository contents. This is the normal way to apply an edit to
`manual/*.json`, `translations/` or `sets.json`.

### Refresh the candidates from new dumps (steps 1-3)

The raw dumps (about 450 MB) are not stored. `intermediate/candidates.jsonl.gz` (about 0.9 MB) is the stored result of
steps 1-2 on the dumps downloaded on 2026-12-18; Wiktionary changes, so new dumps give a somewhat different candidate list
(then re-check the diff of `nouns.json`). Step 2 is deterministic for identical dumps.

```sh
D=./cz-dumps; W=./cz-work; mkdir -p $D $W
curl -L -o $D/en-Czech.jsonl   https://kaikki.org/dictionary/Czech/kaikki.org-dictionary-Czech.jsonl
curl -L -o $D/cs-cestina.jsonl 'https://kaikki.org/cswiktionary/%C4%8De%C5%A1tina/kaikki.org-dictionary-%C4%8De%C5%A1tina.jsonl'
curl -L -o $D/ru-Czech.jsonl   'https://kaikki.org/ruwiktionary/%D0%A7%D0%B5%D1%88%D1%81%D0%BA%D0%B8%D0%B9/kaikki.org-dictionary-%D0%A7%D0%B5%D1%88%D1%81%D0%BA%D0%B8%D0%B9.jsonl'
curl -L -o $D/cs_full.txt      https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/cs/cs_full.txt

python3 -I scripts/data/01_extract.py    $D $W              # dumps -> $W/raw_nouns.jsonl, $W/nonnoun_forms.txt
python3 -I scripts/data/02_candidates.py $W $D/cs_full.txt  # -> intermediate/candidates.jsonl.gz, $W/rejected.tsv
python3 -I scripts/data/03_batches.py    $W/batches         # batch_NNN.in.jsonl for words without a translation
python3 -I scripts/data/04_build.py
```

Step 3 writes nothing when every candidate already has a translation. Otherwise give each batch to a model with
`prompts/translate.txt` and save the answer as `translations/batch_NNN.out.jsonl`.
Words that now have a translation are always kept by step 2, so run 2 again after adding output.

## Layout

- `vzory.py` - ending tables of the 14 patterns, classification, conformity check (shared by 01/02/validate).
- `sets.json` - the 70 semantic classes: id -> [definition, examples].
- `intermediate/candidates.jsonl.gz` - dictionary words with merged paradigms (`lemma, gender, vzor, forms, only, alt,
  irregular, score, geo, model` for step 4; `en, ru_wikt, cs, ru_cs` glosses as hints for step 3). Hand-made words are not in it.
- `translations/` - model output, the only thing it holds; step 4 reads exactly these:
  `batch_*.out.jsonl` (`ru`, `tags`, `flag` ok/drop), `loc_*.out.jsonl` (`locPrep` v/na, `ru_fix`),
  `review_*.out.jsonl` (second-model corrections: `ru_fix`, `tags_fix`, `drop`), `sets_*.out.jsonl` (class ids per word).
  Later files override earlier ones (batch, loc, review). Inputs of the batches are not kept; they are rebuilt from the dictionary.
- `prompts/` - the model prompts: `translate.txt` (batch), `locprep.txt` (loc), `review.txt` (review), `sets.txt` (sets).
- `manual/` and `manual.py` - all hand-made decisions, see below.

## Manual layer (`manual/`)

Every hand edit is in exactly one of three files; `manual.py` validates them (unknown fields, missing targets, duplicates stop
the build) and applies them. Words are addressed by key `lemma|gender` (not by `id`, which shifts with homonym numbering).

| File | Role | Applied in |
|---|---|---|
| `manual/selection.json` | which dictionary words are taken | step 2 (all but `keep`), step 4 (`keep`) |
| `manual/words.json` | words that are made entirely by hand | step 2 (excluded from the dumps), step 4 (added) |
| `manual/patches.json` | point corrections of built entries | step 4, last |

`selection.json` lists: `include` (lemmas always selected, also forming tier 1), `drop` (keys removed), `keep` (keys rescued
from a model `drop` flag), `keep_both_genders` (homonym lemmas kept in two genders), `plural_only_keep` / `singular_only_keep`
(plurale/singulare tantum lemmas that stay).

`words.json` is a list of `{lemma, gender, vzor, ru, tags, sg, pl, [only], irregular, [alt], [locPrep], score, [name]}`.
`sg`/`pl`: 7 space-separated cells (Nom Gen Dat Acc Voc Loc Ins), variants joined by `/`; `pl` is `""` for a singular-only word.
`score` is the frequency score that fixes the word's rank (sum of OpenSubtitles counts of its distinct forms; first names: one
twentieth of that); a new word needs a value similar to its neighbours. `name: true` marks a first name (set `first-name`, tier 2).
Used for irregular words whose dump tables are noisy (člověk, dítě, den, ...), words missing in the dumps (úterý, chleba, Vánoce, ...)
and the 68 first names. A hand-made word takes its `ru`, `tags`, `locPrep` from this file, never from `translations/`.

`patches.json`: `key -> {fields}` with fields `ru`, `tags` (translation/tags), `cells` (`{"sg2": [variants], ...}`, a whole cell,
preferred variant first), `only` (`"sg"`/`"pl"`, the other number is emptied), `irregular: true`, `demote: true` (keeps id/rank but
tier 3 and no sets; for dubious words), `sets_remove` (class ids removed from the model labelling). Patches on a hand-made word
may only use `demote` and `sets_remove`; its paradigm, translation and tags are edited in `words.json`.

To change one thing, edit one place:

| Change | Edit |
|---|---|
| wrong cell / translation / tags of a dictionary word | `patches.json` |
| whole paradigm of a word | `words.json` (adds the word, hides the dump version) |
| remove a word, rescue a model-dropped word, force a lemma into the selection | `selection.json` |
| wrong class for a word | `patches.json` `sets_remove` |

## Pipeline notes

- `02_candidates.py` merges the three Wiktionary extracts per (lemma, gender), classifies into patterns and drops entries whose
  paradigm contradicts the pattern. Selection: score >= 150 (`MIN_SCORE`) plus a top-up of rare patterns, every word that already has
  model output, geo names, nationalities, Vánoce/Velikonoce, all `include` lemmas.
- `tier`: 1 = thematic list (`include`) + most frequent common words (1100 in all), 2 = next 2500 (and all first names), 3 = rest.
- `sets`: 0-4 of the 70 classes in `sets.json`, from `translations/sets_*.out.jsonl` minus `sets_remove`; `first-name` is automatic.
  `validate.py` checks that every id exists in `sets.json`.
- `locPrep` is kept only for words tagged building/place/geo/institution/room/event.

## Schema notes

`forms.sg` / `forms.pl`: 7 cells each (Nom, Gen, Dat, Acc, Voc, Loc, Ins), each cell a list of accepted variants,
preferred first. Optional fields: `alt: true` (stem changes: fleeting vowel, consonant/vowel alternation),
`only: "sg"|"pl"` (the other number is seven empty arrays; all place names and first names are `only: "sg"`),
`locPrep: "v"|"na"` (preposition for location; only for tags building/place/geo/institution/room/event).
`tier`: 1|2|3 (see above). `sets`: optional list of 1-4 class ids from `sets.json`.
`irregular: true` = the paradigm departs from the pattern in two or more cells or has a truncated stem
(mixed kost/píseň nouns such as noc, loď; -um/-us/-ma loans such as muzeum, virus, téma; člověk, dítě, ...);
`vzor` is then the nearest pattern. `rank`: 1 = most frequent (dense, 1..N). `id` = lemma (homonyms would get `-1`, `-2`).
