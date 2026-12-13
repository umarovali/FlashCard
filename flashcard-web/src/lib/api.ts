import axios from 'axios'
import { useAuth } from '@/store/auth'
import type {
  Card,
  PartOfSpeech,
  SetDetail,
  SetSummary,
  Stats,
  Translation,
  User,
  AuthResponse,
  OtpDelivery,
  OtpPurpose,
  Lang,
  QuizAnswer,
  QuizDirection,
  QuizMode,
  QuizResult,
  QuizResultSummary,
  UnitGroup,
  Topic,
  TopicColor,
  TopicDetail,
  TopicSummary,
  QuizPool,
  ScanQuota,
  WordDetails,
  Story,
  StoryEvent,
} from './types'

/** Какие слова взять в тест: наборы и/или юниты, сколько, или конкретные карточки */
export interface QuizCardsParams {
  setIds?: string[]
  topicIds?: string[]
  unitFrom?: number
  unitTo?: number
  count?: number
  cardIds?: string[]
}

const csv = (ids?: string[]) => (ids?.length ? ids.join(',') : undefined)
const quizParams = ({ setIds, cardIds, topicIds, ...params }: QuizCardsParams) => ({
  ...params,
  setIds: csv(setIds),
  cardIds: csv(cardIds),
  topicIds: csv(topicIds),
})

export type TopicInput = { name: string; icon: string; color: TopicColor }

/**
 * Адрес API. В production (Vercel) — бэкенд напрямую, например https://flashcard.faapay.shop/api:
 * прокси Vercel обрывал бы долгие запросы (скан фото) и прятал IP ученика от лимитов запросов.
 * Пусто — /api своего домена, Next проксирует на локальный NestJS (rewrites в next.config).
 */
export const API_BASE = (process.env.NEXT_PUBLIC_API_URL ?? '').replace(/\/$/, '') + '/api'

export const http = axios.create({ baseURL: API_BASE })

http.interceptors.request.use((config) => {
  const token = useAuth.getState().token
  if (token) config.headers.Authorization = `Bearer ${token}`
  return config
})

http.interceptors.response.use(undefined, (error) => {
  // Токен истёк или недействителен — выходим, AuthGate отправит на /login
  if (axios.isAxiosError(error) && error.response?.status === 401 && useAuth.getState().token) {
    useAuth.getState().logout()
  }
  return Promise.reject(error)
})

const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data)

export const api = {
  // lang — на этом языке бот напишет сообщение с кодом
  /** Нужен ли код приглашения для регистрации (закрытый тест) */
  // Это же проверка связи на странице входа: долго не ждём, чтобы быстро подсказать про VPN
  authOptions: () => data<{ inviteRequired: boolean }>(http.get('/auth/options', { timeout: 10_000 })),
  sendOtp: (phone: string, purpose: OtpPurpose, lang: string, inviteCode?: string) =>
    data<OtpDelivery>(http.post('/auth/send-otp', { phone, purpose, lang, inviteCode })),
  verifyOtp: (phone: string, code: string, purpose: OtpPurpose) =>
    data<{ ticket: string }>(http.post('/auth/verify-otp', { phone, code, purpose })),
  register: (body: { firstName: string; lastName: string; password: string; ticket: string; inviteCode?: string }) =>
    data<AuthResponse>(http.post('/auth/register', body)),
  login: (body: { phone: string; password: string }) => data<AuthResponse>(http.post('/auth/login', body)),
  resetPassword: (body: { password: string; ticket: string }) => data<AuthResponse>(http.post('/auth/reset-password', body)),

  me: () => data<User>(http.get('/users/me')),
  updateMe: (body: { firstName: string; lastName: string }) => data<User>(http.patch('/users/me', body)),
  uploadAvatar: (form: FormData) => data<User>(http.post('/users/me/avatar', form)),
  removeAvatar: () => data<User>(http.delete('/users/me/avatar')),
  changePassword: (body: { currentPassword: string; newPassword: string }) =>
    data<{ ok: true }>(http.patch('/users/me/password', body)),

  stats: () => data<Stats>(http.get('/stats')),

  sets: (limit?: number) => data<SetSummary[]>(http.get('/sets', { params: { limit } })),
  set: (id: string) => data<SetDetail>(http.get(`/sets/${id}`)),
  renameSet: (id: string, title: string) => data<SetSummary>(http.patch(`/sets/${id}`, { title })),
  deleteSet: (id: string) => data(http.delete(`/sets/${id}`)),

  cards: (params: { setId?: string; partOfSpeech?: PartOfSpeech; known?: boolean; limit?: number }) =>
    data<Card[]>(http.get('/cards', { params })),
  updateCard: (
    id: string,
    body: Partial<{ word: string; transcription: string; partOfSpeech: PartOfSpeech; translation: Translation; topicIds: string[] }>,
  ) => data<Card>(http.patch(`/cards/${id}`, body)),
  deleteCard: (id: string) => data(http.delete(`/cards/${id}`)),

  review: (cardId: string, known: boolean) => data<Card>(http.post('/reviews', { cardId, known })),

  quizUnits: () => data<UnitGroup[]>(http.get('/quiz/units')),
  quizCards: (params: QuizCardsParams) => data<Card[]>(http.get('/quiz/cards', { params: quizParams(params) })),
  quizPool: (params: QuizCardsParams) => data<QuizPool>(http.get('/quiz/pool', { params: quizParams(params) })),
  // Диктант проверяет ИИ — ответ может идти несколько секунд
  createQuizResult: (body: { mode: QuizMode; direction: QuizDirection; lang: Lang; items: QuizAnswer[] }) =>
    data<QuizResult>(http.post('/quiz/results', body, { timeout: 60_000 })),
  quizResults: (limit?: number) => data<QuizResultSummary[]>(http.get('/quiz/results', { params: { limit } })),
  quizResult: (id: string) => data<QuizResult>(http.get(`/quiz/results/${id}`)),
  acceptQuizItem: (id: string, index: number) => data<QuizResult>(http.patch(`/quiz/results/${id}/items/${index}/accept`)),

  // Новую статью пишет ИИ: до ~10 с, при сбоях связи сервер повторяет
  wordDetails: (cardId: string, lang: Lang) =>
    data<WordDetails>(http.get(`/words/${cardId}`, { params: { lang }, timeout: 60_000 })),

  stories: () => data<Story[]>(http.get('/stories')),
  storyEvent: (id: string, event: StoryEvent) => data<{ ok: true }>(http.post(`/stories/${id}/view`, { event })),

  topics: () => data<TopicSummary[]>(http.get('/topics')),
  topic: (id: string) => data<TopicDetail>(http.get(`/topics/${id}`)),
  createTopic: (body: TopicInput) => data<Topic>(http.post('/topics', body)),
  updateTopic: (id: string, body: Partial<TopicInput & { hidden: boolean }>) => data<Topic>(http.patch(`/topics/${id}`, body)),
  deleteTopic: (id: string) => data(http.delete(`/topics/${id}`)),
  addTopicCards: (id: string, cardIds: string[]) => data<{ added: number }>(http.post(`/topics/${id}/cards`, { cardIds })),
  removeTopicCard: (id: string, cardId: string) => data(http.delete(`/topics/${id}/cards/${cardId}`)),

  scan: (form: FormData) => data<SetDetail>(http.post('/scan', form, { timeout: 120_000 })),
  scanQuota: () => data<ScanQuota>(http.get('/scan/quota')),
  /** «Связаться с нами»: текст и до 5 фото уходят администратору в Telegram */
  sendFeedback: (form: FormData) => data<{ ok: true }>(http.post('/feedback', form, { timeout: 60_000 })),
}
