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

## Rebuild

Raw dumps are not stored in the repo (about 450 MB). Download them into an empty directory:

```sh
D=/tmp/cz-dumps; W=/tmp/cz-work; mkdir -p $D $W
curl -L -o $D/en-Czech.jsonl   https://kaikki.org/dictionary/Czech/kaikki.org-dictionary-Czech.jsonl
curl -L -o $D/cs-cestina.jsonl 'https://kaikki.org/cswiktionary/%C4%8De%C5%A1tina/kaikki.org-dictionary-%C4%8De%C5%A1tina.jsonl'
curl -L -o $D/ru-Czech.jsonl   'https://kaikki.org/ruwiktionary/%D0%A7%D0%B5%D1%88%D1%81%D0%BA%D0%B8%D0%B9/kaikki.org-dictionary-%D0%A7%D0%B5%D1%88%D1%81%D0%BA%D0%B8%D0%B9.jsonl'
curl -L -o $D/cs_full.txt      https://raw.githubusercontent.com/hermitdave/FrequencyWords/master/content/2018/cs/cs_full.txt

python3 -I scripts/data/01_extract.py    $D $W                 # dumps -> raw_nouns.jsonl, nonnoun_forms.txt
python3 -I scripts/data/02_candidates.py $W $D/cs_full.txt     # merge, classify, filter -> candidates.jsonl, rejected.tsv
python3 -I scripts/data/03_batches.py    $W                    # only writes batches for words with no translation yet
python3 -I scripts/data/04_build.py      $W $D/cs_full.txt     # -> public/data/nouns.json
python3 -I scripts/data/validate.py                            # must print ERRORS 0
```

Translations are cached in `translations/`, so a rebuild needs no model unless new words appear
(then `03_batches.py` writes `batch_NNN.in.jsonl`; give each to a model with `translations/prompt.txt`
and save its answer as `batch_NNN.out.jsonl`).

## Files

- `vzory.py` - ending tables of the 14 patterns, classification, conformity check (shared by 02/04/validate).
- `overrides.json` - hand-checked paradigms of frequent irregular nouns (člověk, dítě, oko, den, týden, rok, ...),
  manual drops, keep-lists for singular/plural-only words, manual translation fixes. Wins over everything.
- `names.json` - 68 common first names with hand-built singular paradigms (tags `person`, `name`).
- `translations/batch_*.in/out.jsonl` - model translations/tags/drop flags (prompt: `prompt.txt`).
- `translations/loc_*.in/out.jsonl` - `locPrep` (v/na) for location-like words (prompt: `prompt_locprep.txt`).
- `translations/review_*.in/out.jsonl` - corrections from a second-model review (prompt: `prompt_review.txt`).

## What changed in the second pass (volume, tiers, sets)

- `02_candidates.py`: the lemma form is no longer capped by the median of the other forms (that dropped práce, podzim, pondělí ...),
  `MIN_SCORE` 400 -> 150 (override with env `MIN_SCORE`), verbal-noun limit 300 -> 800, allow-lists for nationalities (`NATION`),
  more places (`GEO`), Vánoce/Velikonoce (`CAL`), every word that already has a translation is always kept,
  `overrides.json -> include` forces lemmas of the hand-made thematic list (~860 words) into the selection.
- `extra.json`: hand-built paradigms for words missing in the dumps or rejected by the filters (úterý, chleba, kakao, Vánoce, schody, ...).
  Skipped when the same lemma is already built from the dumps.
- `overrides.json -> sets_remove`: lemma -> set ids removed from the model labelling (colloquial or odd members).
- `tier`: 1 = thematic list + most frequent common words (~1100), 2 = next 2500 (and all first names), 3 = rest.
- `sets`: 70 small semantic classes (`sets.json`: id -> [definition, examples]). Labelled by `translations/sets_NNN.out.jsonl`
  (prompt: `prompt_sets.txt`, Haiku, 250 words per batch); `first-name` is set automatically from `names.json`.
  `validate.py` checks that every id exists in `sets.json` (0-4 per word).

## Schema notes

`forms.sg` / `forms.pl`: 7 cells each (Nom, Gen, Dat, Acc, Voc, Loc, Ins), each cell a list of accepted variants,
preferred first. Optional fields: `alt: true` (stem changes: fleeting vowel, consonant/vowel alternation),
`only: "sg"|"pl"` (the other number is seven empty arrays; all place names and first names are `only: "sg"`),
`locPrep: "v"|"na"` (preposition for location; only for tags building/place/geo/institution/room/event).
`tier`: 1|2|3 (see above). `sets`: optional list of 1-4 class ids from `sets.json`.
`irregular: true` = the paradigm departs from the pattern in two or more cells or has a truncated stem
(mixed kost/píseň nouns such as noc, loď; -um/-us/-ma loans such as muzeum, virus, téma; člověk, dítě, ...);
`vzor` is then the nearest pattern. `rank`: 1 = most frequent (dense, 1..N). `id` = lemma (homonyms would get `-1`, `-2`).
