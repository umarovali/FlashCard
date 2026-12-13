import axios from 'axios'
import { useAuth } from '@/store/auth'
import type {
  AiCosts,
  Audience,
  Features,
  Funnel,
  Invite,
  Learning,
  Overview,
  Retention,
  StoriesAdmin,
  StoryInput,
  AdminStory,
  UserDetail,
  UserRow,
} from './types'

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
  // Токен истёк или номер убрали из админов — на страницу входа
  const status = axios.isAxiosError(error) ? error.response?.status : undefined
  if ((status === 401 || status === 403) && useAuth.getState().token) useAuth.getState().logout()
  return Promise.reject(error)
})

const data = <T>(p: Promise<{ data: T }>) => p.then((r) => r.data)
export type RangeParams = { from?: string; to?: string }

export const api = {
  login: (phone: string, password: string) =>
    data<{ token: string; user: { firstName: string; lastName: string } }>(
      http.post('/auth/login', { phone, password }),
    ),
  /** Есть ли доступ к аналитике; token — сразу после входа, пока он ещё не сохранён */
  me: (token?: string) =>
    data<{ firstName: string; lastName: string }>(
      http.get('/admin/me', token ? { headers: { Authorization: `Bearer ${token}` } } : undefined),
    ),
  overview: (params: RangeParams) => data<Overview>(http.get('/admin/overview', { params })),
  retention: () => data<Retention>(http.get('/admin/retention')),
  funnel: (params: RangeParams) => data<Funnel>(http.get('/admin/funnel', { params })),
  features: (params: RangeParams) => data<Features>(http.get('/admin/features', { params })),
  learning: (params: RangeParams) => data<Learning>(http.get('/admin/learning', { params })),
  audience: () => data<Audience>(http.get('/admin/audience')),
  ai: (params: RangeParams) => data<AiCosts>(http.get('/admin/ai', { params })),
  users: (search?: string) => data<UserRow[]>(http.get('/admin/users', { params: { search } })),
  user: (id: string) => data<UserDetail>(http.get(`/admin/users/${id}`)),
  invites: () => data<Invite[]>(http.get('/admin/invites')),
  createInvites: (body: { count: number; note?: string; maxUses?: number; publish?: boolean }) =>
    data<{ codes: string[]; published?: boolean; publishError?: string }>(http.post('/admin/invites', body)),
  stories: () => data<StoriesAdmin>(http.get('/admin/stories')),
  createStory: (body: StoryInput) => data<AdminStory>(http.post('/admin/stories', body)),
  updateStory: (id: string, body: StoryInput) => data<AdminStory>(http.put(`/admin/stories/${id}`, body)),
  deleteStory: (id: string) => data<{ ok: true }>(http.delete(`/admin/stories/${id}`)),
  reorderStories: (ids: string[]) => data<{ ok: true }>(http.put('/admin/stories/order', { ids })),
}

/** Текст ошибки для экрана входа */
export function loginError(error: unknown) {
  if (!axios.isAxiosError(error)) return 'Что-то пошло не так'
  if (!error.response) return 'Нет связи с сервером'
  const code = (error.response.data as { code?: string } | undefined)?.code
  if (code === 'INVALID_CREDENTIALS') return 'Неверный номер или пароль'
  if (code === 'PASSWORD_NOT_SET') return 'У аккаунта нет пароля — задайте его в приложении FlashCard'
  if (code === 'USER_NOT_FOUND') return 'Такого номера нет в FlashCard'
  if (code === 'NOT_ADMIN') return 'У этого аккаунта нет доступа к аналитике. Добавьте номер в ADMIN_PHONES на сервере'
  if (error.response.status === 429) return 'Слишком много попыток, подождите минуту'
  return 'Не удалось войти'
}
