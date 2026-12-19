# Data licence

Everything in this directory (`nouns.json`, `templates.json` and the `*.sample.json` files) is licensed under
[Creative Commons Attribution-ShareAlike 4.0 International (CC BY-SA 4.0)](https://creativecommons.org/licenses/by-sa/4.0/legalcode).
The source code of the project (everything outside `public/data/`) is licensed under MIT, see `LICENSE` in the repository root.

## What is covered

- `nouns.json` is a derivative work of Wiktionary data (inflected forms, genders, labels, glosses) and of word
  frequency data. Share-alike applies, so it is distributed under CC BY-SA 4.0.
- `templates.json` contains sentence templates written for this project. They are distributed under CC BY-SA 4.0
  together with the rest of the data, for simplicity.
- `*.sample.json` are small excerpts of the files above and carry the same licence.

## Attribution

- Czech, English and Russian Wiktionary contributors. Data was obtained through [kaikki.org](https://kaikki.org)
  (Wiktextract by Tatu Ylonen), from the Czech (`cswiktionary`), English (`enwiktionary`) and Russian (`ruwiktionary`)
  editions. Wiktionary text is available under CC BY-SA 4.0 and GFDL; see <https://creativecommons.org/licenses/by-sa/4.0/>
  and <https://www.gnu.org/licenses/fdl-1.3.html>.
- Word frequencies: [FrequencyWords](https://github.com/hermitdave/FrequencyWords) by Hermit Dave
  (`content/2018/cs/cs_full.txt`, based on OpenSubtitles 2018), CC BY-SA 4.0.

## Changes

The source data was modified: words were selected and filtered by frequency and part of speech, forms were
normalised and cross-checked between three Wiktionary editions, some paradigms were corrected or added by hand
(`scripts/data/overrides.json`, `forms_fixes.json`, `extra.json`), and Russian translations, tags, semantic classes
and sentence markup were produced with language models and reviewed. The pipeline is in `scripts/data/`.

No warranty is given; the data may contain errors.
