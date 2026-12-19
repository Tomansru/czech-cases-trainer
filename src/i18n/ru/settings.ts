/** Settings screen. */
const text = {
  title: 'Настройки',
  theme: 'Тема',
  themeOpts: [['system', 'Системная'], ['light', 'Светлая'], ['dark', 'Тёмная']] as const,
  forgive: 'Прощать диакритику',
  forgiveHint: 'pany вместо pánů засчитывается, но клетка не продвигается. Выключите, когда начнёте печатать с чешской раскладкой.',
  keys: 'Экранные клавиши диакритики',
  keysHint: '«Авто» — показывать на телефоне и планшете, прятать при наличии физической клавиатуры.',
  keysOpts: [['auto', 'Авто'], ['always', 'Всегда'], ['never', 'Скрыть']] as const,
  goal: 'Дневная цель',
  goalHint: 'Сколько заданий в день. Показывается кольцом на главной.',
  data: 'Данные',
  dataNote: 'Прогресс хранится только в этом браузере. Чтобы перенести его на другое устройство или сохранить копию, экспортируйте файл и импортируйте его там.',
  export: 'Экспорт в файл',
  exported: 'Файл сохранён.',
  import: 'Импорт из файла…',
  importTitle: 'Заменить прогресс из файла?',
  importApplySettings: 'Применить и настройки из файла',
  importConfirm: 'Заменить прогресс',
  reset: 'Сбросить прогресс',
  resetByStage: 'Сбросить один этап',
  resetStageHint: 'Удаляет только данные выбранного этапа; остальной прогресс сохраняется.',
  resetAllTitle: 'Сбросить весь прогресс?',
  resetAllText: 'Будут удалены все ответы, коробки повторения, серии и трудные слова. Настройки сохранятся. Это нельзя отменить — сначала можно сделать экспорт.',
  resetAllConfirm: 'Сбросить всё',
  cancel: 'Отмена',
  about: 'О данных',
  licenseTitle: 'Источники и лицензии',
};

const aboutSources: { name: string; href: string; what: string; license: string }[] = [
  { name: 'Викисловарь (чешский, английский, русский) через kaikki.org', href: 'https://kaikki.org', what: 'падежные формы, род, переводы', license: 'CC BY-SA 4.0 / GFDL' },
  { name: 'FrequencyWords (hermitdave), OpenSubtitles 2018', href: 'https://github.com/hermitdave/FrequencyWords', what: 'частотность слов', license: 'данные CC BY-SA 4.0, код MIT' },
];

export const settings = { ...text, aboutSources };
