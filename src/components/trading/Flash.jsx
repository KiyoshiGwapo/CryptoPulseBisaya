import { useEffect, useRef, useState } from 'react'

/**
 * useFlash(value) returns a CSS class ("ts-flash ts-flash--up|down|neutral")
 * for a short time after the value changes. Numbers flash green when they go
 * up and red when they go down; other values (text) flash cyan.
 */
export function useFlash(value) {
  const prevRef = useRef(value)
  const timerRef = useRef(0)
  const [dir, setDir] = useState('')

  useEffect(() => {
    const prev = prevRef.current
    if (prev === value) return
    prevRef.current = value
    const next = typeof value === 'number' && typeof prev === 'number' ? (value > prev ? 'up' : 'down') : 'neutral'
    setDir(next)
    window.clearTimeout(timerRef.current)
    timerRef.current = window.setTimeout(() => setDir(''), 520)
  }, [value])

  useEffect(() => () => window.clearTimeout(timerRef.current), [])

  return dir ? `ts-flash ts-flash--${dir}` : ''
}

/** Span that flashes when its value changes. */
export function Flash({ value, className = '', style, children }) {
  const flash = useFlash(value)
  return (
    <span className={`${className} ${flash}`.trim()} style={style}>
      {children}
    </span>
  )
}
