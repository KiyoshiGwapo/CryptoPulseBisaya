import { useEffect, useId, useState } from 'react'
import { coinTicker } from '../lib/colors'
import { fmtPct } from '../lib/format'
import { coinLogoUrls } from '../lib/logos'

function smoothPath(pts) {
  if (pts.length < 2) return ''
  let d = `M ${pts[0][0].toFixed(2)} ${pts[0][1].toFixed(2)}`
  for (let i = 0; i < pts.length - 1; i++) {
    const p0 = pts[i - 1] || pts[i]
    const p1 = pts[i]
    const p2 = pts[i + 1]
    const p3 = pts[i + 2] || p2
    const c1x = p1[0] + (p2[0] - p0[0]) / 6
    const c1y = p1[1] + (p2[1] - p0[1]) / 6
    const c2x = p2[0] - (p3[0] - p1[0]) / 6
    const c2y = p2[1] - (p3[1] - p1[1]) / 6
    d += ` C ${c1x.toFixed(2)} ${c1y.toFixed(2)}, ${c2x.toFixed(2)} ${c2y.toFixed(2)}, ${p2[0].toFixed(2)} ${p2[1].toFixed(2)}`
  }
  return d
}

/** Lightweight SVG sparkline / area chart. */
export function Sparkline({
  data,
  width = 120,
  height = 36,
  color = '#c9f64f',
  strokeWidth = 1.6,
  area = true,
  animate = false,
  endDot = false,
  className = '',
}) {
  const gradId = useId().replace(/:/g, '')
  if (!Array.isArray(data) || data.length < 2) return <div style={{ width, height }} className={className} />

  const min = Math.min(...data)
  const max = Math.max(...data)
  const span = max - min || 1
  const padY = Math.max(1.5, strokeWidth)
  const padX = endDot ? 4 : 1
  const pts = data.map((v, i) => [
    padX + (i / (data.length - 1)) * (width - padX * 2),
    padY + (1 - (v - min) / span) * (height - padY * 2),
  ])
  const line = smoothPath(pts)
  const areaPath = `${line} L ${pts[pts.length - 1][0].toFixed(2)} ${height} L ${pts[0][0].toFixed(2)} ${height} Z`
  const last = pts[pts.length - 1]

  return (
    <svg
      viewBox={`0 0 ${width} ${height}`}
      width={width}
      height={height}
      className={className}
      role="img"
      aria-label="Price trend"
      style={{ overflow: 'visible' }}
    >
      <defs>
        <linearGradient id={`sg-${gradId}`} x1="0" y1="0" x2="0" y2="1">
          <stop offset="0%" stopColor={color} stopOpacity="0.3" />
          <stop offset="100%" stopColor={color} stopOpacity="0" />
        </linearGradient>
      </defs>
      {area && <path d={areaPath} fill={`url(#sg-${gradId})`} />}
      <path
        d={line}
        fill="none"
        stroke={color}
        strokeWidth={strokeWidth}
        strokeLinecap="round"
        strokeLinejoin="round"
        pathLength={animate ? 1 : undefined}
        className={animate ? 'spark-path' : undefined}
      />
      {endDot && (
        <>
          <circle cx={last[0]} cy={last[1]} r="5.5" fill={color} opacity="0.22" />
          <circle cx={last[0]} cy={last[1]} r="2.6" fill={color} />
        </>
      )}
    </svg>
  )
}

const CHIP_SIZES = {
  xxs: 'h-4 w-4 rounded-[5px] text-[6px]',
  xs: 'h-6 w-6 rounded-lg text-[8px]',
  sm: 'h-8 w-8 rounded-[10px] text-[10px]',
  md: 'h-10 w-10 rounded-xl text-[11px]',
  lg: 'h-14 w-14 rounded-2xl text-base',
}

/** Coin badge: real logo when one loads, monogram fallback otherwise. */
export function CoinChip({ coin, size = 'sm' }) {
  const color = coin?.color || '#94a3b8'
  const urls = coinLogoUrls(coin)
  const [idx, setIdx] = useState(0)

  useEffect(() => {
    setIdx(0)
  }, [coin?.symbol, coin?.image])

  const src = urls[idx]
  const box = `inline-flex shrink-0 select-none items-center justify-center overflow-hidden font-display font-bold tracking-tight ${
    CHIP_SIZES[size] || CHIP_SIZES.sm
  }`

  if (src) {
    return (
      <span
        aria-hidden="true"
        className={box}
        style={{ backgroundColor: `${color}12`, boxShadow: `inset 0 0 0 1px ${color}2e` }}
      >
        <img
          src={src}
          alt=""
          loading="lazy"
          decoding="async"
          draggable={false}
          onError={() => setIdx((i) => i + 1)}
          className="h-[76%] w-[76%] object-contain"
        />
      </span>
    )
  }

  return (
    <span
      aria-hidden="true"
      className={box}
      style={{ color, backgroundColor: `${color}1c`, boxShadow: `inset 0 0 0 1px ${color}3d` }}
    >
      {coinTicker(coin?.symbol)}
    </span>
  )
}

/** Signed percentage, as plain colored text or a tinted pill. */
export function Pct({ value, digits = 2, chip = false, className = '' }) {
  if (value == null || Number.isNaN(value)) return <span className={className}>—</span>
  const up = value >= 0
  if (chip) {
    return (
      <span
        className={`mono inline-flex items-center rounded-lg border px-1.5 py-0.5 text-[11.5px] font-medium leading-none ${
          up ? 'border-glow/20 bg-glow/[0.09] text-glow' : 'border-rose/20 bg-rose/[0.09] text-rose'
        } ${className}`}
      >
        {fmtPct(value, digits)}
      </span>
    )
  }
  return <span className={`mono ${up ? 'text-glow' : 'text-rose'} ${className}`}>{fmtPct(value, digits)}</span>
}

export function TrendColor(value) {
  return value >= 0 ? '#c9f64f' : '#fb7185'
}

export function PanelHead({ label, title, sub, right, className = '' }) {
  return (
    <div className={`flex flex-wrap items-start justify-between gap-3 ${className}`}>
      <div>
        <div className="label">{label}</div>
        {title && <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">{title}</h2>}
        {sub && <p className="mt-1 text-xs leading-relaxed text-slate-500">{sub}</p>}
      </div>
      {right}
    </div>
  )
}
