export const PARTS_OF_SPEECH = ['noun', 'verb', 'adjective', 'phrase', 'other'] as const
export type PartOfSpeech = (typeof PARTS_OF_SPEECH)[number]

/** Языки перевода слов (на карточках) */
export const LANGS = ['ru', 'kg', 'uz'] as const
export type Lang = (typeof LANGS)[number]

/** Языки интерфейса: перевод слов остаётся на одном из LANGS, а меню и кнопки могут быть и на английском */
export const UI_LANGS = ['ru', 'kg', 'uz', 'en'] as const
export type UiLang = (typeof UI_LANGS)[number]

export type Translation = { ru: string; kg?: string; uz?: string }

export interface User {
  id: string
  firstName: string
  lastName: string
  phone: string
  avatar: string | null
  createdAt: string
}

/** Словарная статья для «Подробнее» — пишет ИИ, общая для всех учеников */
export interface WordEntry {
  word: string
  transcription: string | null
  parts: {
    partOfSpeech: string
    meanings: { translations: string[]; gloss: string; example: { en: string; translation: string } }[]
  }[]
  forms: { kind: string; form: string }[]
}

export interface WordDetails {
  /** true — статья уже была в базе, false — её только что написал ИИ */
  cached: boolean
  entry: WordEntry
}

export interface Card {
  id: string
  word: string
  transcription: string | null
  translation: Translation
  partOfSpeech: PartOfSpeech
  unitNumber: string | null
  position: number
  known: boolean
  reviewCount: number
  lastReviewedAt: string | null
  createdAt: string
  setId: string
  /** Темы слова (id) */
  topicIds: string[]
}

export interface SetSummary {
  id: string
  title: string
  rangeFrom: number | null
  rangeTo: number | null
  createdAt: string
  cardsCount: number
  knownCount: number
}

export interface SetDetail extends Omit<SetSummary, 'cardsCount' | 'knownCount'> {
  cards: Card[]
}

export interface Stats {
  totalCards: number
  knownCards: number
  setsCount: number
  streak: number
  reviewedToday: boolean
}

/** Зачем подтверждаем номер кодом из Telegram */
export type OtpPurpose = 'register' | 'reset'

/** Как доставлен код: сразу в чат бота, ссылкой на бота (первый раз) или на экран (разработка) */
export type OtpDelivery =
  | { channel: 'telegram' }
  | { channel: 'telegram-link'; link: string }
  | { channel: 'dev'; devCode: string }

export interface AuthResponse {
  token: string
  user: User
}

/* ───────── Тест и диктант ───────── */

export type QuizMode = 'test' | 'dictation'

/** forward — слово → перевод, reverse — перевод → слово, mixed — вперемешку */
export const DIRECTIONS = ['forward', 'mixed', 'reverse'] as const
export type QuizDirection = (typeof DIRECTIONS)[number]
/** Верно, верно с опечаткой (полбалла), неверно */
export type Verdict = 'correct' | 'typo' | 'wrong'

/** Юнит из карточек: "42-46" → { from: 42, to: 46 } и число слов в нём */
export interface UnitGroup {
  from: number
  to: number
  count: number
}

export interface QuizResultItem {
  cardId: string
  word: string
  transcription: string | null
  partOfSpeech: PartOfSpeech
  reversed: boolean
  prompt: string
  expected: string
  answer: string | null
  verdict: Verdict
  byAi: boolean
  accepted: boolean
}

export interface QuizResultSummary {
  id: string
  mode: QuizMode
  direction: QuizDirection
  lang: Lang
  total: number
  score: number
  createdAt: string
}

export interface QuizResult extends QuizResultSummary {
  items: QuizResultItem[]
}

export interface QuizAnswer {
  cardId: string
  reversed: boolean
  known?: boolean
  answer?: string
}

/* ───────── Темы ───────── */

/** Готовые темы — их ставит ИИ при сканировании. Порядок как на сервере (common/topics.ts) */
export const TOPIC_KEYS = [
  'animals', 'food', 'people', 'body', 'home', 'school', 'work', 'clothes',
  'nature', 'city', 'travel', 'sport', 'feelings', 'time', 'shopping', 'tech', 'general',
] as const
export type TopicKey = (typeof TOPIC_KEYS)[number]

export const TOPIC_COLORS = ['violet', 'pink', 'orange', 'amber', 'green', 'teal', 'blue', 'slate'] as const
export type TopicColor = (typeof TOPIC_COLORS)[number]

export interface Topic {
  id: string
  /** Готовая тема; null — своя тема ученика (name, icon, color) */
  key: TopicKey | null
  name: string | null
  icon: string | null
  color: TopicColor | null
  hidden: boolean
  createdAt: string
}

export interface TopicSummary extends Topic {
  cardsCount: number
  knownCount: number
}

export interface TopicDetail extends Topic {
  cards: Card[]
}

/** Сколько слов попадёт в тест: всего и по темам в выбранных наборах/юнитах */
export interface QuizPool {
  total: number
  topics: { id: string; count: number }[]
}

/** Лимиты сканов на время теста; remainingToday: null — без ограничений */
export interface ScanQuota {
  usedToday: number
  dailyLimit: number
  used: number
  totalLimit: number
  remainingToday: number | null
}

/** История на главной: несколько слайдов и необязательная кнопка */
export type StorySlide =
  | { type: 'image' | 'video'; url: string; duration?: number }
  | { type: 'text'; text: string; bg: string; duration?: number }

export interface Story {
  id: string
  title: string
  cover: string
  slides: StorySlide[]
  buttonText: string | null
  /** https://… или путь внутри приложения (/scan) */
  buttonUrl: string | null
  seen: boolean
}

export type StoryEvent = 'open' | 'complete' | 'click'
