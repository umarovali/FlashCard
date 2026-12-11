'use client'

import { useTranslation } from 'react-i18next'
import { FiBook, FiLayers, FiZap } from 'react-icons/fi'
import { useAnimatedNumber } from '@/hooks/useAnimatedNumber'
import { useStats } from '@/lib/queries'

function StatItem({ label, value, icon, color }: { label: string; value: number; icon: React.ReactNode; color: string }) {
  const count = useAnimatedNumber(value)
  return (
    <div className="rounded-xl bg-white/10 px-2 py-2.5 text-center">
      <div className="mx-auto mb-1.5 flex h-7 w-7 items-center justify-center rounded-lg" style={{ backgroundColor: color }}>
        {icon}
      </div>
      <p className="font-display text-xl font-bold text-white tabular-nums">{count}</p>
      <p className="mt-0.5 text-[11px] leading-tight text-white/65">{label}</p>
    </div>
  )
}

export default function StatsCard() {
  const { t } = useTranslation()
  const { data } = useStats()

  return (
    <div className="mb-4 px-4">
      <div className="bg-hero relative overflow-hidden rounded-3xl p-4 text-white">
        <p className="mb-2.5 text-[11px] font-medium uppercase tracking-widest text-white/70">{t('home.progress')}</p>
        <div className="grid grid-cols-3 gap-2">
          <StatItem label={t('home.words')} value={data?.knownCards ?? 0} icon={<FiBook size={14} color="white" />} color="rgba(255,215,0,0.3)" />
          <StatItem label={t('home.cards')} value={data?.totalCards ?? 0} icon={<FiLayers size={14} color="white" />} color="rgba(168,158,232,0.3)" />
          <StatItem label={t('home.streak')} value={data?.streak ?? 0} icon={<FiZap size={14} color="white" />} color="rgba(255,107,53,0.3)" />
        </div>
      </div>
    </div>
  )
}
