'use client'

import { useEffect, useRef, useState } from 'react'
import { animate } from 'motion'

/** Плавно «докручивает» число до нового значения (анимация из пакета motion) */
export function useAnimatedNumber(target: number, duration = 1.2) {
  const [value, setValue] = useState(0)
  const from = useRef(0)

  useEffect(() => {
    const controls = animate(from.current, target, {
      duration,
      ease: 'easeOut',
      onUpdate: (v) => setValue(Math.round(v)),
    })
    from.current = target
    return () => controls.stop()
  }, [target, duration])

  return value
}
