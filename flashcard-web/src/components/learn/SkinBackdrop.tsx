import type { CSSProperties } from 'react'
import type { Skin, SkinEffect } from '@/lib/skins'

/** Одинаковые «случайные» числа на сервере и в браузере — иначе React ругается на расхождение разметки */
const rand = (i: number, salt: number) => {
  const x = Math.sin(i * 12.9898 + salt * 78.233) * 43758.5453
  return x - Math.floor(x)
}

interface Particle {
  left: number
  top: number
  size: number
  duration: number
  delay: number
  drift: number
  opacity: number
}

const make = (count: number, salt: number, size: [number, number], duration: [number, number]): Particle[] =>
  Array.from({ length: count }, (_, i) => ({
    left: rand(i, salt) * 100,
    top: rand(i, salt + 1) * 100,
    size: size[0] + rand(i, salt + 2) * (size[1] - size[0]),
    duration: duration[0] + rand(i, salt + 3) * (duration[1] - duration[0]),
    // Отрицательная задержка: частицы уже в пути, а не стартуют все разом сверху
    delay: -rand(i, salt + 4) * duration[1],
    drift: (rand(i, salt + 5) - 0.5) * 60,
    opacity: 0.45 + rand(i, salt + 6) * 0.5,
  }))

const PARTICLES: Record<SkinEffect, Particle[]> = {
  snow: make(16, 1, [2, 5], [7, 13]),
  stars: make(12, 2, [2, 4], [2.5, 5]),
  bubbles: make(10, 3, [5, 14], [6, 11]),
  petals: make(9, 4, [8, 13], [8, 14]),
}

/** Узор, живой эффект и волны под содержимым карточки. Анимации — только transform и opacity */
export default function SkinBackdrop({ skin, compact = false }: { skin: Skin; compact?: boolean }) {
  const { pattern, effect, waves } = skin
  if (!pattern && !effect && !waves) return null
  // В маленьких превью частиц меньше: их там шесть на экране
  const particles = effect ? PARTICLES[effect].slice(0, compact ? 6 : undefined) : []

  return (
    <div aria-hidden className="pointer-events-none absolute inset-0 overflow-hidden rounded-[inherit]">
      {pattern && (
        <div
          className="absolute inset-0"
          style={{ backgroundImage: pattern.image, backgroundSize: `${pattern.size}px`, opacity: pattern.opacity }}
        />
      )}
      {particles.map((p, i) => (
        <span
          key={i}
          className={`skin-particle skin-${effect}`}
          style={
            {
              left: `${p.left}%`,
              top: effect === 'stars' ? `${p.top}%` : undefined,
              width: p.size,
              height: p.size,
              opacity: p.opacity,
              animationDuration: `${p.duration}s`,
              animationDelay: `${p.delay}s`,
              '--drift': `${p.drift}px`,
            } as CSSProperties
          }
        />
      ))}
      {waves && (
        <div className="absolute inset-x-0 bottom-0 h-14">
          <Wave className="skin-wave-slow h-full opacity-25" />
          <Wave className="skin-wave-fast h-10 opacity-30" />
        </div>
      )}
    </div>
  )
}

// Две одинаковые волны подряд: сдвиг на половину ширины даёт бесшовный повтор
function Wave({ className }: { className: string }) {
  return (
    <svg viewBox="0 0 800 60" preserveAspectRatio="none" className={`absolute bottom-0 left-0 w-[200%] ${className}`}>
      <path d="M0 30 Q100 8 200 30 T400 30 T600 30 T800 30 V60 H0Z" fill="white" />
    </svg>
  )
}
