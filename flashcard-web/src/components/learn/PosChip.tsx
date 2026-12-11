import type { ReactNode } from 'react'
import type { Face } from '@/lib/skins'

/** Чип части речи с цветной точкой — одинаковый во всех дизайнах карточек */
export default function PosChip({ face, children }: { face: Face; children: ReactNode }) {
  return (
    <span className="inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold" style={{ background: face.chip, color: face.fg }}>
      <span className="h-2 w-2 shrink-0 rounded-full" style={{ background: face.dot, boxShadow: `0 0 0 2px ${face.chip}` }} />
      {children}
    </span>
  )
}
