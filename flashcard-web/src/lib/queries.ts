import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query'
import { api, type QuizCardsParams } from './api'
import { useAuth } from '@/store/auth'
import type { Card, Lang, QuizResult, SetDetail, Story, StoryEvent, User } from './types'
import { isNetworkError } from './errors'

export const keys = {
  me: ['me'] as const,
  stats: ['stats'] as const,
  sets: ['sets'] as const,
  setsList: (limit?: number) => ['sets', 'list', limit ?? 'all'] as const,
  set: (id: string) => ['sets', 'detail', id] as const,
  cards: (params: object) => ['cards', params] as const,
  quizUnits: ['quiz', 'units'] as const,
  topics: ['topics'] as const,
  topic: (id: string) => ['topics', id] as const,
  quizResults: ['quiz', 'results'] as const,
  quizResult: (id: string) => ['quiz', 'results', id] as const,
  scanQuota: ['scan', 'quota'] as const,
  authOptions: ['auth', 'options'] as const,
}

const useAuthed = () => !!useAuth((s) => s.token)

/* ───────── Чтение ───────── */

export function useMe() {
  const setUser = useAuth((s) => s.setUser)
  const cached = useAuth((s) => s.user)
  return useQuery({
    queryKey: keys.me,
    queryFn: async () => {
      const user = await api.me()
      setUser(user)
      return user
    },
    enabled: useAuthed(),
    initialData: cached ?? undefined,
    initialDataUpdatedAt: 0, // всё равно обновить с сервера
  })
}

export const useStats = () =>
  useQuery({ queryKey: keys.stats, queryFn: api.stats, enabled: useAuthed() })

export const useSets = (limit?: number) =>
  useQuery({ queryKey: keys.setsList(limit), queryFn: () => api.sets(limit), enabled: useAuthed() })

export const useSet = (id: string) =>
  useQuery({ queryKey: keys.set(id), queryFn: () => api.set(id), enabled: useAuthed() && !!id })

/** Все слова ученика (до 1000) — для «Добавить слова» в тему */
export const useLibraryCards = (enabled = true) =>
  useQuery({
    queryKey: keys.cards({ limit: 1000 }),
    queryFn: () => api.cards({ limit: 1000 }),
    enabled: useAuthed() && enabled,
  })

export const useAllCards = (enabled = true) =>
  useQuery({
    queryKey: keys.cards({ limit: 200 }),
    queryFn: () => api.cards({ limit: 200 }),
    enabled: useAuthed() && enabled,
  })

export const useTopics = () => useQuery({ queryKey: keys.topics, queryFn: api.topics, enabled: useAuthed() })

export const useTopic = (id: string) =>
  useQuery({ queryKey: keys.topic(id), queryFn: () => api.topic(id), enabled: useAuthed() && !!id })

/** Сколько слов в выборке теста — пересчитывает сервер при каждом изменении выбора */
export const useQuizPool = (params: QuizCardsParams, enabled = true) =>
  useQuery({
    queryKey: ['quiz', 'pool', params],
    queryFn: () => api.quizPool(params),
    enabled: useAuthed() && enabled,
    placeholderData: (prev) => prev,
  })

export const useQuizUnits = () =>
  useQuery({ queryKey: keys.quizUnits, queryFn: api.quizUnits, enabled: useAuthed() })

/**
 * Случайная выборка для теста. Сессия идёт по одной выборке: фоновые обновления выключены,
 * а nonce даёт новую выборку при «Пройти ещё раз».
 */
export const useQuizCards = (params: QuizCardsParams, nonce: string) =>
  useQuery({
    queryKey: ['quiz', 'cards', params, nonce],
    queryFn: () => api.quizCards(params),
    enabled: useAuthed(),
    staleTime: Infinity,
    gcTime: 0,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
  })

export const useQuizResults = (limit?: number) =>
  useQuery({ queryKey: [...keys.quizResults, limit ?? 'all'], queryFn: () => api.quizResults(limit), enabled: useAuthed() })

export const useQuizResult = (id: string) =>
  useQuery({ queryKey: keys.quizResult(id), queryFn: () => api.quizResult(id), enabled: useAuthed() && !!id })

/** «Подробнее» о слове: статья не меняется — грузим один раз за сессию */
export const useWordDetails = (cardId: string | undefined, lang: Lang) =>
  useQuery({
    queryKey: ['words', cardId, lang],
    queryFn: () => api.wordDetails(cardId!, lang),
    enabled: useAuthed() && !!cardId,
    staleTime: Infinity,
    // Сервер сам повторяет запрос к ИИ; здесь — только если не дошли до сервера
    retry: (count, error) => count < 1 && isNetworkError(error),
  })

/** Истории на главной: при возвращении на главную обновляем не чаще раза в минуту */
export const useStories = () =>
  useQuery({ queryKey: ['stories'], queryFn: api.stories, enabled: useAuthed(), staleTime: 60_000 })

/**
 * Открыл / досмотрел / нажал кнопку. Плитка сразу становится «просмотренной», а порядок ряда
 * меняем только при следующей загрузке — чтобы плитки не прыгали под пальцем.
 */
export function useStoryEvent() {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, event }: { id: string; event: StoryEvent }) => api.storyEvent(id, event),
    onMutate: ({ id, event }) => {
      if (event === 'open') qc.setQueryData<Story[]>(['stories'], (list) => list?.map((s) => (s.id === id ? { ...s, seen: true } : s)))
    },
  })
}

/* ───────── Изменения ───────── */

/** После изменений обновляем всё, что зависит от наборов и карточек */
function useInvalidateLibrary() {
  const qc = useQueryClient()
  return () =>
    Promise.all([
      qc.invalidateQueries({ queryKey: keys.sets }),
      qc.invalidateQueries({ queryKey: keys.stats }),
      qc.invalidateQueries({ queryKey: ['cards'] }),
      qc.invalidateQueries({ queryKey: keys.topics }),
      qc.invalidateQueries({ queryKey: ['quiz', 'pool'] }),
    ])
}

export function useScan() {
  const qc = useQueryClient()
  const invalidate = useInvalidateLibrary()
  return useMutation({
    mutationFn: api.scan,
    onSuccess: (set) => {
      qc.setQueryData(keys.set(set.id), set)
      invalidate()
    },
    // И удачный, и упёршийся в лимит скан меняют остаток
    onSettled: () => qc.invalidateQueries({ queryKey: keys.scanQuota }),
  })
}

/** Остаток сканов — на экране сканера */
export function useScanQuota() {
  return useQuery({ queryKey: keys.scanQuota, queryFn: api.scanQuota })
}

/** Настройки экрана входа: нужен ли код приглашения */
export function useAuthOptions() {
  return useQuery({ queryKey: keys.authOptions, queryFn: api.authOptions, staleTime: Infinity, retry: 1 })
}

export function useRenameSet() {
  const invalidate = useInvalidateLibrary()
  return useMutation({
    mutationFn: ({ id, title }: { id: string; title: string }) => api.renameSet(id, title),
    onSuccess: invalidate,
  })
}

export function useDeleteSet() {
  const qc = useQueryClient()
  const invalidate = useInvalidateLibrary()
  return useMutation({
    mutationFn: api.deleteSet,
    onSuccess: (_, id) => {
      qc.removeQueries({ queryKey: keys.set(id) })
      invalidate()
    },
  })
}

export function useUpdateCard(setId: string) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn: ({ id, ...body }: { id: string } & Parameters<typeof api.updateCard>[1]) => api.updateCard(id, body),
    onSuccess: (card) => {
      // Сразу подменяем карточку в кэше набора — без лишнего запроса
      qc.setQueryData<SetDetail>(keys.set(setId), (old) =>
        old ? { ...old, cards: old.cards.map((c) => (c.id === card.id ? card : c)) } : old,
      )
      qc.invalidateQueries({ queryKey: ['cards'] })
      // Темы слова могли поменяться
      qc.invalidateQueries({ queryKey: keys.topics })
      qc.invalidateQueries({ queryKey: ['quiz', 'pool'] })
    },
  })
}

export function useDeleteCard(setId: string) {
  const qc = useQueryClient()
  const invalidate = useInvalidateLibrary()
  return useMutation({
    mutationFn: api.deleteCard,
    onMutate: async (id) => {
      // Оптимистично убираем карточку из списка
      await qc.cancelQueries({ queryKey: keys.set(setId) })
      const prev = qc.getQueryData<SetDetail>(keys.set(setId))
      qc.setQueryData<SetDetail>(keys.set(setId), (old) =>
        old ? { ...old, cards: old.cards.filter((c) => c.id !== id) } : old,
      )
      return { prev }
    },
    onError: (_e, _id, ctx) => ctx?.prev && qc.setQueryData(keys.set(setId), ctx.prev),
    onSettled: invalidate,
  })
}

export function useReview() {
  return useMutation({
    mutationFn: ({ card, known }: { card: Card; known: boolean }) => api.review(card.id, known),
  })
}

/** Сохранить тест или диктант: сервер проверяет ответы и обновляет прогресс карточек */
export function useCreateQuizResult() {
  const qc = useQueryClient()
  const invalidate = useInvalidateLibrary()
  return useMutation({
    mutationFn: api.createQuizResult,
    onSuccess: (result) => {
      qc.setQueryData(keys.quizResult(result.id), result)
      qc.invalidateQueries({ queryKey: keys.quizResults })
      invalidate()
    },
  })
}

/** «Я ответил правильно» — слово засчитывается, итог пересчитывается */
export function useAcceptQuizItem() {
  const qc = useQueryClient()
  const invalidate = useInvalidateLibrary()
  return useMutation({
    mutationFn: ({ id, index }: { id: string; index: number }) => api.acceptQuizItem(id, index),
    onSuccess: (result: QuizResult) => {
      qc.setQueryData(keys.quizResult(result.id), result)
      qc.invalidateQueries({ queryKey: keys.quizResults })
      invalidate()
    },
  })
}

/* ───────── Темы ───────── */

function useTopicMutation<V, R>(mutationFn: (vars: V) => Promise<R>) {
  const qc = useQueryClient()
  return useMutation({
    mutationFn,
    onSuccess: () =>
      Promise.all([
        qc.invalidateQueries({ queryKey: keys.topics }),
        qc.invalidateQueries({ queryKey: ['quiz', 'pool'] }),
        qc.invalidateQueries({ queryKey: ['sets', 'detail'] }),
      ]),
  })
}

export const useCreateTopic = () => useTopicMutation(api.createTopic)
export const useUpdateTopic = () =>
  useTopicMutation(({ id, ...body }: { id: string } & Parameters<typeof api.updateTopic>[1]) => api.updateTopic(id, body))
export const useDeleteTopic = () => useTopicMutation(api.deleteTopic)
export const useAddTopicCards = () =>
  useTopicMutation(({ id, cardIds }: { id: string; cardIds: string[] }) => api.addTopicCards(id, cardIds))
export const useRemoveTopicCard = () =>
  useTopicMutation(({ id, cardId }: { id: string; cardId: string }) => api.removeTopicCard(id, cardId))

/** Изменения профиля: сервер возвращает обновлённого пользователя — кладём его в кэш и стор */
function useMeMutation<V>(mutationFn: (vars: V) => Promise<User>) {
  const qc = useQueryClient()
  const setUser = useAuth((s) => s.setUser)
  return useMutation({
    mutationFn,
    onSuccess: (user) => {
      setUser(user)
      qc.setQueryData(keys.me, user)
    },
  })
}

export const useUpdateMe = () => useMeMutation(api.updateMe)
export const useUploadAvatar = () => useMeMutation(api.uploadAvatar)
export const useRemoveAvatar = () => useMeMutation<void>(api.removeAvatar)

export const useChangePassword = () => useMutation({ mutationFn: api.changePassword })

export { useInvalidateLibrary }

export const useSendFeedback = () => useMutation({ mutationFn: api.sendFeedback })
