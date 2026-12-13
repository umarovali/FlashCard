import { useQuery } from '@tanstack/react-query'
import dayjs from 'dayjs'
import { api, type RangeParams } from './api'
import { useRange } from '@/store/range'

/** Начало «всего времени» — день запуска теста */
export const LAUNCH_DATE = process.env.NEXT_PUBLIC_LAUNCH_DATE || '2026-12-01'

/** Выбранный период → from/to для запросов */
export function useRangeParams(): RangeParams {
  const { preset, from, to } = useRange()
  const today = dayjs().format('YYYY-MM-DD')
  if (preset === 'custom') return { from, to }
  if (preset === 'all') return { from: LAUNCH_DATE, to: today }
  return { from: dayjs().subtract(Number(preset) - 1, 'day').format('YYYY-MM-DD'), to: today }
}

export const useOverview = () => {
  const p = useRangeParams()
  return useQuery({ queryKey: ['overview', p], queryFn: () => api.overview(p) })
}
export const useRetention = () => useQuery({ queryKey: ['retention'], queryFn: api.retention })
export const useFunnel = () => {
  const p = useRangeParams()
  return useQuery({ queryKey: ['funnel', p], queryFn: () => api.funnel(p) })
}
export const useFeatures = () => {
  const p = useRangeParams()
  return useQuery({ queryKey: ['features', p], queryFn: () => api.features(p) })
}
export const useLearning = () => {
  const p = useRangeParams()
  return useQuery({ queryKey: ['learning', p], queryFn: () => api.learning(p) })
}
export const useAudience = () => useQuery({ queryKey: ['audience'], queryFn: api.audience })
export const useAi = () => {
  const p = useRangeParams()
  return useQuery({ queryKey: ['ai', p], queryFn: () => api.ai(p) })
}
export const useUsers = (search: string) =>
  useQuery({ queryKey: ['users', search], queryFn: () => api.users(search || undefined) })
export const useUser = (id: string) => useQuery({ queryKey: ['user', id], queryFn: () => api.user(id) })
export const useInvites = () => useQuery({ queryKey: ['invites'], queryFn: api.invites })
export const useStories = () => useQuery({ queryKey: ['stories'], queryFn: api.stories })
