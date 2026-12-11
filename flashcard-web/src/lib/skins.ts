import type { PartOfSpeech } from './types'

/**
 * Дизайны карточек («скины»), как фоны чатов в Telegram. В каждом дизайне у каждой части речи свой стиль,
 * но смысл цвета везде один (как в FAQ): существительное — розовый/красный, глагол — синий,
 * прилагательное — жёлтый, фраза — серый, остальное — зелёный.
 */
export const SKIN_IDS = ['classic', 'newyear', 'space', 'notebook', 'ocean', 'sakura'] as const
export type SkinId = (typeof SKIN_IDS)[number]

/** Живые эффекты поверх карточки */
export type SkinEffect = 'snow' | 'stars' | 'bubbles' | 'petals'

/** Значения CSS: bg — для свойства background (можно несколько слоёв), остальное — цвета */
export interface PosLook {
  bg: string
  fg: string
  title: string
  dot: string
}

export interface Skin {
  id: SkinId
  /** Тёмная ли карточка — от этого зависят подложки (чип, кнопки) */
  dark: boolean
  pos: Record<PartOfSpeech, PosLook>
  /** Узор, повторяющийся по всей карточке */
  pattern?: { image: string; size: number; opacity: number }
  effect?: SkinEffect
  /** Волны внизу карточки (океан) */
  waves?: boolean
  /** Затемнение/осветление обратной стороны, чтобы стороны отличались */
  veil: string
}

const svg = (body: string, size: number) =>
  `url("data:image/svg+xml,${encodeURIComponent(`<svg xmlns='http://www.w3.org/2000/svg' width='${size}' height='${size}'>${body}</svg>`)}")`

// Снежинка: три линии крест-накрест с «веточками»
const flake = (x: number, y: number, r: number) => {
  const arms = [0, 60, 120]
    .map((a) => `<line x1='${x}' y1='${y - r}' x2='${x}' y2='${y + r}' transform='rotate(${a} ${x} ${y})'/>`)
    .join('')
  return `<g stroke='white' stroke-width='1.2' stroke-linecap='round'>${arms}</g><circle cx='${x}' cy='${y}' r='1.3' fill='white'/>`
}
const SNOWFLAKES = svg(flake(14, 14, 7) + flake(42, 40, 5) + `<circle cx='44' cy='12' r='1.2' fill='white'/><circle cx='12' cy='44' r='1' fill='white'/>`, 56)

const STARFIELD = svg(
  [
    [6, 10, 0.9],
    [30, 4, 0.6],
    [54, 18, 1.2],
    [18, 32, 0.7],
    [44, 40, 0.9],
    [64, 52, 0.6],
    [10, 60, 1.1],
    [34, 66, 0.7],
  ]
    .map(([x, y, r]) => `<circle cx='${x}' cy='${y}' r='${r}' fill='white'/>`)
    .join(''),
  72,
)

// Цветок сакуры: пять лепестков вокруг центра
const blossom = (x: number, y: number, s: number, color: string) =>
  [0, 72, 144, 216, 288]
    .map((a) => `<ellipse cx='${x}' cy='${y - s}' rx='${s * 0.55}' ry='${s}' fill='${color}' transform='rotate(${a} ${x} ${y})'/>`)
    .join('') + `<circle cx='${x}' cy='${y}' r='${s * 0.35}' fill='white' opacity='.8'/>`
const BLOSSOMS = svg(blossom(16, 18, 6, '#f48fb1') + blossom(46, 46, 4.5, '#f8bbd0'), 64)

/** Тетрадь в клетку: бумага, клетка и красное поле слева */
const notebook = (paper: string, line: string) =>
  [
    'linear-gradient(90deg, transparent 34px, rgba(229, 72, 77, 0.55) 34px, rgba(229, 72, 77, 0.55) 36px, transparent 36px)',
    `linear-gradient(${line} 1px, transparent 1px) 0 0 / 22px 22px`,
    `linear-gradient(90deg, ${line} 1px, transparent 1px) 0 0 / 22px 22px`,
    paper,
  ].join(', ')

/** Космос: две туманности на тёмном небе */
const nebula = (glow: string, glow2: string, sky: string) =>
  `radial-gradient(120% 80% at 90% 0%, ${glow}, transparent 60%), radial-gradient(100% 70% at 0% 100%, ${glow2}, transparent 65%), ${sky}`

const gradient = (from: string, to: string) => `linear-gradient(160deg, ${from}, ${to})`

const classicPos = (pos: PartOfSpeech): PosLook => ({
  bg: `var(--${pos}-bg)`,
  fg: `var(--${pos}-fg)`,
  title: `var(--${pos}-title)`,
  dot: `var(--${pos}-fg)`,
})

export const SKINS: Record<SkinId, Skin> = {
  classic: {
    id: 'classic',
    dark: false,
    pos: {
      noun: classicPos('noun'),
      verb: classicPos('verb'),
      adjective: classicPos('adjective'),
      phrase: classicPos('phrase'),
      other: classicPos('other'),
    },
    veil: 'transparent',
  },
  newyear: {
    id: 'newyear',
    dark: true,
    pos: {
      noun: { bg: gradient('#d63d4a', '#7a0f22'), fg: '#ffd9dc', title: '#ffffff', dot: '#ff9aa5' },
      verb: { bg: gradient('#3a6fd8', '#0f2259'), fg: '#d6e4ff', title: '#ffffff', dot: '#8fb6ff' },
      adjective: { bg: gradient('#e2a52c', '#8a4a08'), fg: '#fff1cf', title: '#ffffff', dot: '#ffd36b' },
      phrase: { bg: gradient('#6b7a92', '#2a3242'), fg: '#e3e9f3', title: '#ffffff', dot: '#c9d4e6' },
      other: { bg: gradient('#249162', '#0a3b26'), fg: '#d3f5e3', title: '#ffffff', dot: '#7fe0ac' },
    },
    pattern: { image: SNOWFLAKES, size: 56, opacity: 0.16 },
    effect: 'snow',
    veil: 'rgba(5, 10, 30, 0.35)',
  },
  space: {
    id: 'space',
    dark: true,
    pos: {
      noun: { bg: nebula('rgba(236, 72, 153, 0.6)', 'rgba(124, 58, 237, 0.45)', '#140b26'), fg: '#f9c6e0', title: '#ffffff', dot: '#f472b6' },
      verb: { bg: nebula('rgba(59, 130, 246, 0.6)', 'rgba(14, 165, 233, 0.4)', '#081226'), fg: '#c7dcff', title: '#ffffff', dot: '#60a5fa' },
      adjective: { bg: nebula('rgba(249, 115, 22, 0.55)', 'rgba(234, 179, 8, 0.4)', '#1d1008'), fg: '#ffe0bd', title: '#ffffff', dot: '#fbbf24' },
      phrase: { bg: nebula('rgba(148, 163, 184, 0.45)', 'rgba(99, 102, 241, 0.3)', '#0f1220'), fg: '#dbe1ec', title: '#ffffff', dot: '#cbd5e1' },
      other: { bg: nebula('rgba(16, 185, 129, 0.5)', 'rgba(20, 184, 166, 0.35)', '#06171a'), fg: '#c4f3df', title: '#ffffff', dot: '#34d399' },
    },
    pattern: { image: STARFIELD, size: 72, opacity: 0.55 },
    effect: 'stars',
    veil: 'rgba(0, 0, 10, 0.3)',
  },
  notebook: {
    id: 'notebook',
    dark: false,
    pos: {
      noun: { bg: notebook('#fff1f4', 'rgba(219, 112, 147, 0.22)'), fg: '#9a3557', title: '#1f2a5c', dot: '#e05a87' },
      verb: { bg: notebook('#eef5ff', 'rgba(70, 130, 220, 0.22)'), fg: '#2f5b9e', title: '#1f2a5c', dot: '#4a86e0' },
      adjective: { bg: notebook('#fff9e6', 'rgba(210, 160, 40, 0.25)'), fg: '#8a5a0a', title: '#1f2a5c', dot: '#e0a22a' },
      phrase: { bg: notebook('#f7f6f2', 'rgba(120, 120, 110, 0.2)'), fg: '#5a5a55', title: '#1f2a5c', dot: '#8c8c84' },
      other: { bg: notebook('#f1f9ec', 'rgba(90, 160, 70, 0.22)'), fg: '#3d6e1f', title: '#1f2a5c', dot: '#5aa83a' },
    },
    veil: 'rgba(255, 255, 255, 0.35)',
  },
  ocean: {
    id: 'ocean',
    dark: true,
    pos: {
      noun: { bg: gradient('#ff8a7a', '#b8324a'), fg: '#ffe2dc', title: '#ffffff', dot: '#ffc2b8' },
      verb: { bg: gradient('#3fa6ff', '#0b3a8a'), fg: '#d8ecff', title: '#ffffff', dot: '#9ad2ff' },
      adjective: { bg: gradient('#f7c46c', '#b8661a'), fg: '#fff2d6', title: '#ffffff', dot: '#ffe08f' },
      phrase: { bg: gradient('#7c9bb0', '#2c4659'), fg: '#e2edf4', title: '#ffffff', dot: '#c4dbe8' },
      other: { bg: gradient('#32c9a2', '#0a5f4c'), fg: '#d4f7ec', title: '#ffffff', dot: '#8ff0d2' },
    },
    effect: 'bubbles',
    waves: true,
    veil: 'rgba(0, 20, 40, 0.3)',
  },
  sakura: {
    id: 'sakura',
    dark: false,
    pos: {
      noun: { bg: gradient('#ffe6ef', '#ffc1d6'), fg: '#9a3a5c', title: '#5e1533', dot: '#e05a87' },
      verb: { bg: gradient('#e8f0ff', '#c6d6ff'), fg: '#3f5aa8', title: '#1e2c66', dot: '#5b7fe0' },
      adjective: { bg: gradient('#fff3dc', '#ffd6ad'), fg: '#9a5520', title: '#5e2f0a', dot: '#f0a040' },
      phrase: { bg: gradient('#f7f0f2', '#e4d8dd'), fg: '#6e5864', title: '#3a2a32', dot: '#a48a96' },
      other: { bg: gradient('#e8f8ee', '#c3ead2'), fg: '#3c7a52', title: '#1a4a2c', dot: '#4fb878' },
    },
    pattern: { image: BLOSSOMS, size: 64, opacity: 0.22 },
    effect: 'petals',
    veil: 'rgba(255, 255, 255, 0.4)',
  },
}

export const getSkin = (id: string | undefined): Skin => SKINS[id as SkinId] ?? SKINS.classic

export type CardSide = 'front' | 'back'

/** Готовые стили одной стороны карточки */
export interface Face extends PosLook {
  /** Подложка для чипа части речи и кнопок */
  chip: string
  border?: string
  /** Рисовать ли узор и эффекты на этой стороне */
  decorated: boolean
}

export function skinFace(skin: Skin, pos: string, side: CardSide = 'front'): Face {
  const look = skin.pos[pos as PartOfSpeech] ?? skin.pos.other
  const chip = skin.id === 'classic' ? `color-mix(in srgb, ${look.fg} 12%, transparent)` : skin.dark ? 'rgba(255, 255, 255, 0.16)' : 'rgba(255, 255, 255, 0.65)'

  if (side === 'front') return { ...look, chip, decorated: true }
  // Классика: ответ на нейтральной белой карточке, как раньше
  if (skin.id === 'classic')
    return { bg: 'var(--surface)', fg: 'var(--muted)', title: 'var(--ink)', dot: look.dot, chip, border: '1px solid var(--line)', decorated: false }
  return { ...look, bg: `linear-gradient(${skin.veil}, ${skin.veil}), ${look.bg}`, chip, decorated: true }
}
