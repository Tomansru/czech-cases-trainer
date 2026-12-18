# Czech Cases Trainer

Веб-тренажёр склонения чешских существительных для русскоязычных: 14 образцов (vzory), 7 падежей, ед. и мн. число, путь от таблиц образцов до распознавания падежа в предложении. Статический сайт (Vite + React + TypeScript), без бэкенда; прогресс хранится в `localStorage`. Полная спецификация — [`docs/SPEC.md`](docs/SPEC.md), принятые решения — [`docs/DECISIONS.md`](docs/DECISIONS.md).

## Запуск

```bash
npm install
npm run dev        # http://localhost:5173  (отладка движка: /#/debug)
npm test           # юнит-тесты (vitest)
npm run typecheck
npm run lint
npm run build      # статическая сборка в dist/ (base './', hash-роутинг — работает с любого подпути)
```

## Структура

```
src/
  domain/          чистый TS без React/DOM: типы, образцы (vzory.ts — единственный источник таблиц),
                   согласные, проверка ответа, правила-объяснения, дистракторы, вокализация предлогов,
                   шаблоны предложений, Лейтнер/планировщик, лестница подсказок, генераторы заданий
                   (generators/), оценка ответа (evaluate.ts), сессия-автомат (session.ts)
    __fixtures__/  60 выверенных слов всех образцов + 23 шаблона для тестов
  storage/         localStorage: версия схемы, миграции, отложенная запись, экспорт/импорт
  data/loaders.ts  ленивая загрузка public/data/*.json (фолбэк на *.sample.json)
  app/             App (роуты), store (прогресс+настройки), useSession, useData
  ui/screens/      экраны (сейчас только DebugScreen), ui/styles
  i18n/ru.ts       строки интерфейса
public/data/       nouns.json (словарь), templates.json (шаблоны предложений), *.sample.json
scripts/           сборка словаря из Викисловаря (scripts/data), валидатор шаблонов
design/            макеты дизайнера
```

## Данные

- `public/data/nouns.json` — ~5200 существительных со всеми падежными формами, собраны из Викисловаря (cs.wiktionary) скриптами `scripts/data/` и вычитаны; схема — SPEC §5.2.
- `public/data/templates.json` — ~500 шаблонов предложений, автор — человек; проверка: `node scripts/validate-templates.mjs`.
- Таблицы 14 образцов — `src/domain/vzory.ts` (SPEC §4).
