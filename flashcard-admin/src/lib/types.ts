/** Ответы /api/admin/* (flashcard-back/src/admin/analytics.service.ts) */

export interface Range {
  from: string
  to: string
  prevFrom: string
  prevTo: string
  today: string
  length: number
}

export interface DayPoint {
  day: string
  newUsers: number
  activeUsers: number
  weeklyActive: number
  usersCumulative: number
  scans: number
  scansFailed: number
  cards: number
  reviews: number
  tests: number
  dictations: number
  costUsd: number
}

export interface Totals {
  newUsers: number
  scans: number
  cards: number
  reviews: number
  quizzes: number
  costUsd: number
}

export interface Overview {
  range: Range
  usersTotal: number
  dau: number
  wau: number
  mau: number
  active: number
  activePrev: number
  cardsTotal: number
  knownTotal: number
  costTotal: number
  current: Totals
  previous: Totals
  scanBudget: { used: number; limit: number }
  /** Неудачных сканов сегодня (по Бишкеку), вместе с админами */
  scanFailedToday: number
  series: DayPoint[]
}

export interface Retention {
  dayN: { day: number; eligible: number; exact: number; orLater: number }[]
  cohorts: { week: string; size: number; weeks: number[] }[]
}

export interface Funnel {
  range: Range
  steps: { key: string; users: number }[]
  medianMinutesToFirstScan: number | null
}

export interface Features {
  range: Range
  activeUsers: number
  features: { key: string; users: number; actions: number }[]
  screens: { screen: string; views: number; users: number }[]
}

/** Одна неудачная попытка скана */
export interface ScanFailure {
  id: string
  at: string
  code: string
  /** Техническая причина: «connection: Connection error.», «529: Overloaded» */
  detail: string | null
  /** Сколько раз сервер обращался к ИИ; 0 — до ИИ не дошло (например, плохое фото) */
  attempts: number
  durationMs: number
  userId: string
  name: string
  /** Получился ли у ученика скан в течение часа после ошибки */
  recovered: boolean
}

export interface Learning {
  range: Range
  quizzes: { mode: string; count: number; avgScore: number; avgWords: number }[]
  reviews: { total: number; known: number; users: number }
  scan: {
    ok: number
    failed: number
    avgDurationMs: number
    avgCards: number
    cardsScanned: number
    failures: { code: string; count: number }[]
    recentFailures: ScanFailure[]
  }
  edits: { cards: number; fields: { field: string; count: number }[] }
  speak: { source: string; count: number }[]
  words: { cards: number; known: number; avgCards: number; avgKnown: number }
}

export type Breakdown = { value: string; users: number }[]

export interface Audience {
  usersTotal: number
  usersWithDevice: number
  os: Breakdown
  browser: Breakdown
  standalone: Breakdown
  lang: Breakdown
  translationLang: Breakdown
  accent: Breakdown
  theme: Breakdown
  skin: Breakdown
}

export interface AiCosts {
  range: Range
  daily: { day: string; scan: number; grade: number; topics: number; word: number }[]
  kinds: {
    kind: string
    requests: number
    inputTokens: number
    outputTokens: number
    costUsd: number
    avgCostUsd: number
  }[]
  topUsers: { id: string; name: string; requests: number; costUsd: number }[]
  totalUsd: number
  avgScanUsd: number
  scanBudget: { used: number; limit: number }
}

export interface UserRow {
  id: string
  firstName: string
  lastName: string
  phone: string
  inviteCode: string | null
  isAdmin: boolean
  createdAt: string
  lastActiveAt: string | null
  activeDays: number
  scans: number
  cards: number
  known: number
  reviews: number
  quizzes: number
  costUsd: number
  os: string | null
  browser: string | null
  standalone: boolean
}

export interface UserDetail extends UserRow {
  activity: { day: string; events: number; reviews: number; scans: number; quizzes: number }[]
  timeline: { at: string; type: string; details: Record<string, unknown> | null }[]
}

export interface Invite {
  code: string
  note: string | null
  maxUses: number
  usedCount: number
  createdAt: string
  users: { id: string; firstName: string; lastName: string; createdAt: string }[]
}

/** Слайд истории — как в stories.dto.ts на бэкенде */
export type StorySlide =
  | { type: 'image' | 'video'; url: string; duration?: number }
  | { type: 'text'; text: string; bg: string; duration?: number }

/** Что отправляем при создании и изменении истории */
export interface StoryInput {
  title: string
  cover: string
  slides: StorySlide[]
  buttonText: string | null
  buttonUrl: string | null
  startsAt: string | null
  endsAt: string | null
  published: boolean
}

export interface AdminStory extends StoryInput {
  id: string
  position: number
  createdAt: string
  updatedAt: string
  /** Учеников открыли / досмотрели / нажали кнопку (без админов) */
  views: number
  completions: number
  clicks: number
}

export interface StoriesAdmin {
  /** Всего учеников — для доли «открыли» */
  students: number
  stories: AdminStory[]
}
