/**
 * Что нового — по версиям, новые сверху. Тексты лежат в локалях: whatsNew.<key>.title / .text.
 * date — день выхода: ученик, который зарегистрировался позже, старой версии не видел,
 * и рассказывать ему «что изменилось» незачем.
 */
export type NewsIcon = 'direction' | 'card' | 'scan' | 'book' | 'wifi' | 'globe' | 'list' | 'stories'

export interface Release {
  version: string
  date: string
  items: { key: string; icon: NewsIcon }[]
}

export const RELEASES: Release[] = [
  {
    version: '1.5.0',
    date: '2026-12-14T00:00:00+06:00',
    items: [{ key: 'stories', icon: 'stories' }],
  },
  {
    version: '1.4.0',
    date: '2026-12-14T00:00:00+06:00',
    items: [
      { key: 'english', icon: 'globe' },
      { key: 'langPicker', icon: 'list' },
    ],
  },
  {
    version: '1.3.0',
    date: '2026-12-14T00:00:00+06:00',
    items: [{ key: 'details', icon: 'book' }],
  },
  {
    version: '1.2.0',
    date: '2026-12-14T00:00:00+06:00',
    items: [
      { key: 'directions', icon: 'direction' },
      { key: 'cleanCard', icon: 'card' },
    ],
  },
  {
    version: '1.1.0',
    date: '2026-12-14T00:00:00+06:00',
    items: [
      { key: 'scanner', icon: 'scan' },
      { key: 'printed', icon: 'book' },
      { key: 'vpn', icon: 'wifi' },
    ],
  },
]

/** Сравнение версий вида 1.2.0: меньше нуля — a старше b */
export function compareVersions(a: string, b: string) {
  const pa = a.split('.').map(Number)
  const pb = b.split('.').map(Number)
  for (let i = 0; i < Math.max(pa.length, pb.length); i++) {
    const diff = (pa[i] ?? 0) - (pb[i] ?? 0)
    if (diff) return diff
  }
  return 0
}

/**
 * Какие версии показать после обновления: вышли позже последней просмотренной
 * и после регистрации ученика. seen = null — окно ещё ни разу не показывали: значит, ученик был на 1.0.0
 */
export function unseenReleases(seen: string | null, userCreatedAt: string | undefined) {
  const created = userCreatedAt ? new Date(userCreatedAt).getTime() : 0
  return RELEASES.filter((r) => compareVersions(r.version, seen ?? '1.0.0') > 0 && created < new Date(r.date).getTime())
}
