/** Русские подписи для ключей из аналитики */

export const FEATURE_LABELS: Record<string, string> = {
  scan: 'Сканер страниц',
  learn: 'Учить (карточки)',
  test: 'Тест',
  dictation: 'Диктант',
  speak: 'Произношение',
  card_edit: 'Правка карточки',
  custom_topic: 'Своя тема',
  install: 'Установка на экран',
  accent_change: 'Смена акцента',
  lang_change: 'Смена языка',
  theme_change: 'Тёмная тема',
  skin_change: 'Дизайн карточек',
}

export const FUNNEL_LABELS: Record<string, string> = {
  registered: 'Зарегистрировались',
  scanned: 'Сделали скан',
  learned: 'Учили карточки',
  quizzed: 'Прошли тест или диктант',
  returned: 'Вернулись (2+ дня)',
  week2: 'Активны на 2-й неделе',
}

export const EVENT_LABELS: Record<string, string> = {
  app_open: 'Вход в приложение',
  scan: 'Скан',
  quiz: 'Тест / диктант',
  learn: 'Учёба по карточкам',
  speak: 'Прослушивание слова',
  card_edit: 'Правка карточки',
  accent_change: 'Смена акцента',
  lang_change: 'Смена языка',
  translation_lang_change: 'Смена языка перевода',
  theme_change: 'Смена темы',
  skin_change: 'Смена дизайна карточек',
  learn_only_unknown_change: 'Настройка «только невыученные»',
  learn_both_ways_change: 'Настройка «в обе стороны»',
  learn_direction_change: 'Настройка «как спрашивать»',
  whats_new_show: 'Показ «Что нового»',
  word_details_open: 'Открыл «Подробнее» о слове',
  install_click: 'Кнопка «Установить»',
  install_result: 'Ответ на установку',
  install_banner_hide: 'Баннер установки скрыт',
  scan_limit_hit: 'Лимит сканов',
}

export const SCAN_ERRORS: Record<string, string> = {
  NO_WORDS: 'На фото нет слов',
  TOO_MANY_WORDS: 'Слишком много слов',
  BAD_IMAGE: 'Плохое фото',
  REFUSED: 'ИИ отказался',
  AI_UNREACHABLE: 'Нет связи с ИИ',
  AI_UNAVAILABLE: 'ИИ недоступен',
  AI_BUSY: 'ИИ перегружен',
  RANGE_INVALID: 'Неверный диапазон',
  UNKNOWN: 'Другое',
}

export const EDIT_FIELDS: Record<string, string> = {
  word: 'Слово',
  transcription: 'Транскрипция',
  partOfSpeech: 'Часть речи',
  'translation.ru': 'Перевод (рус)',
  'translation.kg': 'Перевод (кыр)',
  'translation.uz': 'Перевод (узб)',
}

export const AI_KINDS: Record<string, string> = {
  scan: 'Сканы',
  grade: 'Проверка диктанта',
  topics: 'Подбор тем',
  word: '«Подробнее» о слове',
}

export const AUDIENCE_LABELS: Record<string, string> = {
  os: 'Система',
  browser: 'Браузер',
  standalone: 'Установлено на экран',
  lang: 'Язык интерфейса',
  translationLang: 'Язык перевода',
  accent: 'Акцент',
  theme: 'Тема',
  skin: 'Дизайн карточек',
}

const VALUE_LABELS: Record<string, string> = {
  android: 'Android',
  ios: 'iPhone / iPad',
  windows: 'Windows',
  mac: 'Mac',
  telegram: 'Telegram (встроенный)',
  instagram: 'Instagram (встроенный)',
  facebook: 'Facebook (встроенный)',
  whatsapp: 'WhatsApp (встроенный)',
  webview: 'Встроенный браузер',
  'ios-webview': 'Встроенный браузер iOS',
  chrome: 'Chrome',
  safari: 'Safari',
  samsung: 'Samsung Internet',
  yandex: 'Яндекс Браузер',
  edge: 'Edge',
  firefox: 'Firefox',
  true: 'Да',
  false: 'Нет',
  ru: 'Русский',
  kg: 'Кыргызский',
  uz: 'Узбекский',
  en: 'Английский',
  'en-GB': 'Британский',
  'en-US': 'Американский',
  light: 'Светлая',
  dark: 'Тёмная',
  other: 'Другое',
  classic: 'Классика',
  newyear: 'Новогодний',
  space: 'Космос',
  notebook: 'Тетрадь',
  ocean: 'Океан',
  sakura: 'Сакура',
  accepted: 'установлено',
  dismissed: 'отказ',
  prompt: 'системное окно',
  guide: 'инструкция',
  '?': 'Нет данных',
}

export const valueLabel = (value: string) => VALUE_LABELS[value] ?? value

export const SPEAK_SOURCES: Record<string, string> = {
  server: 'Голос с сервера',
  device: 'Голос телефона',
}

export const QUIZ_MODES: Record<string, string> = { test: 'Тест', dictation: 'Диктант' }
