import dayjs from 'dayjs'

const int = new Intl.NumberFormat('ru-RU')

export const fmtNum = (n: number) => int.format(Math.round(n))
export const fmtDec = (n: number, digits = 1) =>
  new Intl.NumberFormat('ru-RU', { maximumFractionDigits: digits }).format(n)
export const fmtPct = (part: number, total: number) =>
  total > 0 ? `${fmtDec((part / total) * 100, part / total < 0.1 ? 1 : 0)}%` : '—'

/** Доллары: копейки видно, но без лишних нулей ($0.0021, $1.25, $120) */
export function fmtUsd(n: number) {
  if (n === 0) return '$0'
  const digits = n < 0.01 ? 4 : n < 1 ? 3 : 2
  return `$${new Intl.NumberFormat('en-US', { maximumFractionDigits: digits }).format(n)}`
}

export const fmtDay = (day: string) => dayjs(day).format('D MMM')
export const fmtDate = (at: string | null | undefined) =>
  at ? dayjs(at).format('D MMM YYYY, HH:mm') : '—'
/** Дата и время по Бишкеку — как у учеников, независимо от часового пояса компьютера */
export const fmtLocalTime = (at: string) =>
  new Date(at).toLocaleString('ru-RU', {
    timeZone: 'Asia/Bishkek',
    day: 'numeric',
    month: 'short',
    hour: '2-digit',
    minute: '2-digit',
  })
export const fmtAgo = (at: string | null | undefined) => {
  if (!at) return 'ни разу'
  const days = dayjs().startOf('day').diff(dayjs(at).startOf('day'), 'day')
  if (days <= 0) return 'сегодня'
  if (days === 1) return 'вчера'
  return `${days} дн. назад`
}
export const fmtMinutes = (m: number | null) => {
  if (m === null) return '—'
  if (m < 60) return `${fmtDec(m, 0)} мин`
  if (m < 60 * 24) return `${fmtDec(m / 60, 1)} ч`
  return `${fmtDec(m / 60 / 24, 1)} дн`
}
