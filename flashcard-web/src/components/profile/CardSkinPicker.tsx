'use client'

import { useState } from 'react'
import { AnimatePresence, motion } from 'motion/react'
import { List, Popup } from 'antd-mobile'
import { useTranslation } from 'react-i18next'
import { FiCheck, FiLayers } from 'react-icons/fi'
import { useMounted } from '@/hooks/useMounted'
import { useSettings } from '@/store/settings'
import { getSkin, skinFace, SKIN_IDS, type Skin, type SkinId } from '@/lib/skins'
import SkinBackdrop from '@/components/learn/SkinBackdrop'
import PosChip from '@/components/learn/PosChip'
import { PARTS_OF_SPEECH, type PartOfSpeech } from '@/lib/types'

// Слово-пример для каждой части речи
const SAMPLES: Record<PartOfSpeech, { word: string; ipa: string }> = {
  noun: { word: 'apple', ipa: '/ˈæp.əl/' },
  verb: { word: 'run', ipa: '/rʌn/' },
  adjective: { word: 'happy', ipa: '/ˈhæp.i/' },
  phrase: { word: 'give up', ipa: '/ɡɪv ʌp/' },
  other: { word: 'quickly', ipa: '/ˈkwɪk.li/' },
}

/** Пункт настроек «Дизайн карточек» и окно выбора, как фоны чатов в Telegram */
export default function CardSkinPicker({ iconClassName }: { iconClassName: string }) {
  const { t } = useTranslation()
  const mounted = useMounted()
  const current = useSettings((s) => s.cardSkin)
  const [open, setOpen] = useState(false)
  const skin = getSkin(mounted ? current : 'classic')

  return (
    <>
      <List.Item
        prefix={<FiLayers className={iconClassName} size={17} />}
        description={t('profile.cardSkinHint')}
        onClick={() => setOpen(true)}
        extra={
          <span className="flex items-center gap-2 text-sm text-muted">
            {t(`skins.${skin.id}`)}
            <span className="h-5 w-5 rounded-md shadow-[0_0_0_1px_rgba(0,0,0,0.08)]" style={{ background: skin.pos.noun.bg }} />
          </span>
        }
      >
        {t('profile.cardSkin')}
      </List.Item>
      <Popup
        visible={open}
        onMaskClick={() => setOpen(false)}
        onClose={() => setOpen(false)}
        destroyOnClose
        bodyClassName="!rounded-t-3xl !bg-surface max-h-[92dvh] overflow-y-auto"
      >
        <Picker onClose={() => setOpen(false)} />
      </Popup>
    </>
  )
}

function Picker({ onClose }: { onClose: () => void }) {
  const { t } = useTranslation()
  const current = useSettings((s) => s.cardSkin)
  const setCardSkin = useSettings((s) => s.setCardSkin)
  const [pos, setPos] = useState<PartOfSpeech>('noun')
  const skin = getSkin(current)

  return (
    <div className="px-4 pb-[calc(1rem+env(safe-area-inset-bottom))] pt-5">
      <p className="text-center font-display text-lg font-bold text-ink">{t('profile.cardSkin')}</p>

      {/* Большое живое превью выбранного дизайна */}
      <div className="relative mt-4 h-48">
        <AnimatePresence initial={false}>
          <motion.div
            key={skin.id + pos}
            initial={{ opacity: 0, scale: 0.97 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.3 }}
            className="absolute inset-0"
          >
            <Preview skin={skin} pos={pos} label={t(`pos.short.${pos}`)} />
          </motion.div>
        </AnimatePresence>
      </div>

      {/* Части речи: в каждом дизайне у каждой свой стиль */}
      <div className="mt-3 flex flex-wrap justify-center gap-1.5">
        {PARTS_OF_SPEECH.map((p) => {
          const active = p === pos
          return (
            <button
              key={p}
              onClick={() => setPos(p)}
              aria-pressed={active}
              className={`flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                active ? 'bg-brand text-white' : 'bg-surface-2 text-brand-text'
              }`}
            >
              <span className="h-2 w-2 rounded-full" style={{ background: skin.pos[p].dot }} />
              {t(`pos.short.${p}`)}
            </button>
          )
        })}
      </div>

      <div className="mt-5 grid grid-cols-3 gap-3">
        {SKIN_IDS.map((id) => (
          <SkinTile key={id} id={id} pos={pos} selected={id === skin.id} name={t(`skins.${id}`)} onSelect={() => setCardSkin(id)} />
        ))}
      </div>

      <button onClick={onClose} className="bg-hero mt-5 w-full rounded-2xl py-3 font-semibold text-white">
        {t('common.close')}
      </button>
    </div>
  )
}

function Preview({ skin, pos, label }: { skin: Skin; pos: PartOfSpeech; label: string }) {
  const face = skinFace(skin, pos)
  return (
    <div className="relative flex h-full flex-col overflow-hidden rounded-3xl p-4 shadow-card" style={{ background: face.bg, color: face.fg }}>
      <SkinBackdrop skin={skin} />
      <div className="relative">
        <PosChip face={face}>{label}</PosChip>
      </div>
      <div className="relative flex flex-1 flex-col items-center justify-center">
        <p className="font-display text-[28px] font-bold leading-tight" style={{ color: face.title }}>
          {SAMPLES[pos].word}
        </p>
        <p className="mt-1 font-ipa text-sm">{SAMPLES[pos].ipa}</p>
      </div>
    </div>
  )
}

function SkinTile({ id, pos, selected, name, onSelect }: { id: SkinId; pos: PartOfSpeech; selected: boolean; name: string; onSelect: () => void }) {
  const skin = getSkin(id)
  const face = skinFace(skin, pos)
  return (
    <motion.button whileTap={{ scale: 0.95 }} onClick={onSelect} aria-pressed={selected} className="flex flex-col items-center gap-1.5 outline-none">
      <span
        className={`relative flex h-24 w-full items-center justify-center overflow-hidden rounded-2xl shadow-card transition-shadow ${
          selected ? 'ring-[3px] ring-brand ring-offset-2 ring-offset-surface' : ''
        }`}
        style={{ background: face.bg }}
      >
        <SkinBackdrop skin={skin} compact />
        <span className="relative font-display text-xl font-bold" style={{ color: face.title }}>
          Aa
        </span>
        {/* Пять точек — цвета частей речи в этом дизайне */}
        <span className="absolute bottom-1.5 left-1/2 flex -translate-x-1/2 gap-1 rounded-full px-1.5 py-1" style={{ background: face.chip }}>
          {PARTS_OF_SPEECH.map((p) => (
            <span key={p} className="h-1.5 w-1.5 rounded-full" style={{ background: skin.pos[p].dot }} />
          ))}
        </span>
        <AnimatePresence>
          {selected && (
            <motion.span
              initial={{ scale: 0 }}
              animate={{ scale: 1 }}
              exit={{ scale: 0 }}
              className="absolute right-1.5 top-1.5 flex h-5 w-5 items-center justify-center rounded-full bg-brand text-white"
            >
              <FiCheck size={12} strokeWidth={3} />
            </motion.span>
          )}
        </AnimatePresence>
      </span>
      <span className={`text-xs ${selected ? 'font-semibold text-brand-text' : 'text-muted'}`}>{name}</span>
    </motion.button>
  )
}
