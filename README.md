# Czech Cases Trainer

English | [Русский](README.ru.md)

**Live site: <https://pad.tomans.ru>**

A web trainer for Czech noun declension, aimed at Russian speakers at roughly A1-A2 level. It covers 14 declension patterns (vzory), 7 cases, singular and plural, and takes the learner from pattern tables to recognising the case of a noun inside a sentence.

**The user interface is in Russian only.** The Czech content (nouns, forms, sentences) is shown with Russian translations and explanations, so the app is not useful without reading Russian.

It is a static site (Vite + React 19 + TypeScript) with no backend. Progress and settings are stored in the browser's `localStorage`, with export/import. The full design specification ([`docs/SPEC.md`](docs/SPEC.md)) and the decision log ([`docs/DECISIONS.md`](docs/DECISIONS.md)) are written in Russian.

## Features

- 8447 Czech nouns with all case forms in singular and plural, Russian translations, tags and frequency tiers.
- 502 sentence templates (prepositions, verbs, quantities) that produce exercises with a highlighted case trigger.
- 14 declension patterns, with reference tables and rule-based explanations of mistakes.
- Spaced repetition (Leitner boxes) with a "review for today" session, and an error-review step at the end of each session.
- A ladder of hints, L1-L6, that removes one aid at a time; the level adjusts automatically from the learner's results.
- Reference pages and statistics. Hash routing, so it works from any URL prefix.

## Learning stages

0. Cases and questions: case numbers, Czech question words, correspondence to Russian cases.
1. Consonants and pattern choice: hard, soft and ambiguous consonants; choosing one of the 14 patterns by gender and ending.
2. Patterns: the tables of the 14 patterns, in portions (singular first, then plural).
3. Words of one type: forms of words that share a pattern.
4. Mixed cases: words of different patterns shuffled together.
5. Sentences: put the right form into a Czech sentence.
6. Case recognition: step by step (pattern, case, form) with the hints removed.

Hint levels: L1 shows everything (cell, table, pattern, case, trigger, gender); each next level removes one aid, down to L6 with no hints (the table of levels is in SPEC section 6.2).

## Quick start

Requires Node.js and npm.

```bash
npm install
npm run dev        # http://localhost:5173 (engine debug page: /#/debug)
npm test           # unit tests (vitest), including smoke tests on the real data
npm run typecheck
npm run lint
npm run build      # static build into dist/
npm run preview    # serve the built site locally
```

`npm run build` produces a plain static folder `dist/` (relative base `./`, hash routing). Upload it to any static host (nginx, GitHub Pages, S3, ...), including a sub-path.

## Project structure

```
src/
  domain/          pure TypeScript (no React/DOM): types, patterns (vzory.ts is the single source
                   of the tables), consonants, answer checking, explanations, distractors, preposition
                   vocalisation, sentence templates, Leitner scheduler, hint ladder, exercise
                   generators, answer evaluation, session state machine
    __fixtures__/  hand-checked words and templates used in tests
  storage/         localStorage: schema version, migrations, debounced writes, export/import
  data/loaders.ts  lazy loading of public/data/*.json (falls back to *.sample.json)
  app/             routes, store (progress + settings), session and data hooks
  ui/              screens, components, reference, statistics, settings, styles
  i18n/ru.ts       interface strings (Russian)
public/data/       nouns.json, templates.json, *.sample.json, LICENSE.md
scripts/           dictionary build pipeline (scripts/data), template validator
docs/              specification and decision log (Russian)
design/            design mockups
```

## Data

- `public/data/nouns.json`: 8447 nouns with all forms, Russian translations, tags, semantic classes and a `tier` (1 = core, 1100 words; 2 = 2554; 3 = 4793). Schema: SPEC section 5.2.
- `public/data/templates.json`: 502 sentence templates. Validate with `node scripts/validate-templates.mjs`.
- The tables of the 14 patterns live in `src/domain/vzory.ts`.

How the dictionary was built:

- Inflected forms and grammatical data come from Wiktionary (Czech, English and Russian editions) via [kaikki.org](https://kaikki.org) (Wiktextract) dumps.
- Word frequencies come from [hermitdave/FrequencyWords](https://github.com/hermitdave/FrequencyWords) (OpenSubtitles 2018).
- Russian translations, tags, semantic classes and sentence markup were generated with language models and then reviewed.
- Hand corrections are in `scripts/data/forms_fixes.json` (apply with `python3 -I scripts/data/apply_fixes.py`); check with `python3 -I scripts/data/validate.py` (should print `ERRORS 0`).

The raw dumps (about 450 MB) are not stored in the repository. Rebuilding is optional, since `nouns.json` is committed; commands and script order are in [`scripts/data/README.md`](scripts/data/README.md). Model translations are cached in `scripts/data/translations/`.

## Known limitations

- Forms of rare words come from Wiktionary and may contain errors; tier 3 words have not been proofread.
- Roughly 1-1.5 % of generated sentences sound odd.
- The interface is Russian only.

## License

Code: MIT, see [`LICENSE`](LICENSE). Data in `public/data/`: CC BY-SA 4.0, derived from Wiktionary and FrequencyWords; attribution and details in [`public/data/LICENSE.md`](public/data/LICENSE.md).
