'use client'

import { useEffect, useRef, useState } from 'react'
import { List, Switch, Tag } from 'antd-mobile'
import { FiBell, FiGlobe, FiMoon, FiSun, FiType, FiVolume2 } from 'react-icons/fi'
import { useTheme } from 'next-themes'
import { GB, US } from 'country-flag-icons/react/3x2'
import { useTranslation } from 'react-i18next'
import { useLanguage } from '@/hooks/useLanguage'
import { useMounted } from '@/hooks/useMounted'
import { useSettings, type Accent } from '@/store/settings'
import { speak } from '@/lib/speak'
import { track } from '@/lib/track'
import { Section } from '@/components/shared/ui'
import LanguageSheet from '@/components/shared/LanguageSheet'
import AccentPreview from './AccentPreview'
import CardSkinPicker from './CardSkinPicker'
import { LANGS, UI_LANGS } from '@/lib/types'
import { LANG_NAMES } from '@/lib/lang'

// Флаги — SVG: эмодзи-флаги Windows не рисует и показывает буквы «GB», «US»
const flag = (Flag: typeof GB) => <Flag className="block h-[14px] w-[21px] rounded-[3px] shadow-[0_0_0_1px_rgba(0,0,0,0.08)]" />
const ACCENTS: { value: Accent; label: React.ReactNode; title: string }[] = [
  { value: 'en-GB', label: flag(GB), title: 'British English' },
  { value: 'en-US', label: flag(US), title: 'American English' },
]

function Chips<T extends string>({ items, value, onChange }: { items: { value: T; label: React.ReactNode; title?: string }[]; value: T; onChange: (v: T) => void }) {
  return (
    <div className="flex gap-1">
      {items.map((item) => (
        <button
          key={item.value}
          onClick={() => onChange(item.value)}
          aria-label={item.title}
          aria-pressed={value === item.value}
          className={`rounded-full px-2.5 py-1 text-xs font-medium outline-none transition-colors focus-visible:ring-2 focus-visible:ring-brand/50 ${
            value === item.value ? 'bg-brand text-white' : 'bg-surface-2 text-brand-text'
          }`}
        >
          {item.label}
        </button>
      ))}
    </div>
  )
}

export default function SettingsSection() {
  const { t } = useTranslation()
  const mounted = useMounted()
  const { resolvedTheme, setTheme } = useTheme()
  const { lang, changeLanguage } = useLanguage()
  const translationLang = useSettings((s) => s.translationLang)
  const setTranslationLang = useSettings((s) => s.setTranslationLang)
  const accent = useSettings((s) => s.accent)
  const setAccent = useSettings((s) => s.setAccent)
  // Какое окно выбора языка открыто: интерфейса или перевода
  const [sheet, setSheet] = useState<'ui' | 'translation' | null>(null)

  // Пример «water» после смены акцента: показываем несколько секунд, повторное нажатие продлевает
  const [preview, setPreview] = useState<Accent | null>(null)
  const [playing, setPlaying] = useState(false)
  const hideTimer = useRef<ReturnType<typeof setTimeout>>(undefined)
  useEffect(() => () => clearTimeout(hideTimer.current), [])

  const sayWater = (value: Accent) =>
    speak('water', value, { onStart: () => setPlaying(true), onEnd: () => setPlaying(false) })

  // Сразу даём послушать: в слове «water» разница акцентов хорошо слышна
  const changeAccent = (value: Accent) => {
    setAccent(value)
    sayWater(value)
    setPreview(value)
    clearTimeout(hideTimer.current)
    hideTimer.current = setTimeout(() => setPreview(null), 4000)
  }

  // Тема известна только на клиенте — до этого не рисуем переключатель «не в том» положении
  const isDark = mounted && resolvedTheme === 'dark'
  const icon = 'text-brand-text'

  return (
    <Section title={t('profile.settings')}>
      <List className="section-list">
        <List.Item prefix={<FiGlobe className={icon} size={17} />} extra={<span className="text-sm text-muted">{LANG_NAMES[lang]}</span>} onClick={() => setSheet('ui')}>
          {t('profile.interfaceLanguage')}
        </List.Item>
        <List.Item
          prefix={<FiType className={icon} size={17} />}
          description={t('profile.translationLanguageHint')}
          extra={<span className="text-sm text-muted">{LANG_NAMES[mounted ? translationLang : 'ru']}</span>}
          onClick={() => setSheet('translation')}
        >
          {t('profile.translationLanguage')}
        </List.Item>
        <List.Item
          prefix={<FiVolume2 className={icon} size={17} />}
          description={t('profile.accentHint')}
          extra={<Chips items={ACCENTS} value={mounted ? accent : 'en-GB'} onChange={changeAccent} />}
        >
          {t('profile.accent')}
        </List.Item>
        <AccentPreview accent={preview} playing={playing} onReplay={sayWater} />
        <CardSkinPicker iconClassName={icon} />
        <List.Item
          prefix={isDark ? <FiMoon className={icon} size={17} /> : <FiSun className={icon} size={17} />}
          extra={<Switch checked={isDark} disabled={!mounted} onChange={(v) => {
                setTheme(v ? 'dark' : 'light')
                track('theme_change', { value: v ? 'dark' : 'light' })
              }} />}
        >
          {t('profile.darkTheme')}
        </List.Item>
        <List.Item
          prefix={<FiBell className={icon} size={17} />}
          extra={
            <Tag color="default" fill="outline" round>
              {t('common.soon')}
            </Tag>
          }
        >
          {t('profile.notifications')}
        </List.Item>
      </List>
      <LanguageSheet
        visible={sheet === 'ui'}
        title={t('profile.interfaceLanguage')}
        langs={UI_LANGS}
        value={lang}
        onChange={changeLanguage}
        onClose={() => setSheet(null)}
      />
      <LanguageSheet
        visible={sheet === 'translation'}
        title={t('profile.translationLanguage')}
        hint={t('profile.translationLanguageHint')}
        langs={LANGS}
        value={translationLang}
        onChange={setTranslationLang}
        onClose={() => setSheet(null)}
      />
    </Section>
  )
}
