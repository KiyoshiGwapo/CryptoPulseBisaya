import { fmtPct } from '../lib/format'
import { PanelHead, Pct } from './ui'

const CX = 140
const CY = 105
const R = 96
const START = 150
const SWEEP = 240

function polar(deg, r = R) {
  const rad = (deg * Math.PI) / 180
  return [CX + r * Math.cos(rad), CY + r * Math.sin(rad)]
}

const ARC = `M ${polar(START).map((n) => n.toFixed(2)).join(' ')} A ${R} ${R} 0 1 1 ${polar(START + SWEEP).map((n) => n.toFixed(2)).join(' ')}`

function barTone(score) {
  if (score < 45) return '#fb7185'
  if (score < 56) return '#fbbf24'
  return '#c9f64f'
}

export function MoodPanel({ market }) {
  const { mood } = market
  const { score, label, sentiment, factors, summary } = mood
  const needle = polar(START + (score / 100) * SWEEP)
  const chipTone =
    label === 'BEARISH'
      ? 'border-rose/25 bg-rose/10 text-rose'
      : label === 'NEUTRAL'
        ? 'border-amber-400/25 bg-amber-400/10 text-amber-300'
        : 'border-glow/25 bg-glow/10 text-glow'

  return (
    <section className="panel flex flex-col p-5 sm:p-6 lg:col-span-5">
      <PanelHead
        label="Market mood · now"
        title="How does the market feel?"
        right={
          <span className="chip">
            <span className="h-1.5 w-1.5 rounded-full bg-glow-2" />
            {sentiment.label}
          </span>
        }
      />

      <div className="relative mx-auto mt-5 w-full max-w-[310px]">
        <svg viewBox="0 0 280 190" className="w-full" role="img" aria-label={`Market mood score ${score} out of 100`}>
          <defs>
            <linearGradient id="moodGrad" x1="0" y1="0" x2="1" y2="0">
              <stop offset="0%" stopColor="#fb7185" />
              <stop offset="38%" stopColor="#fbbf24" />
              <stop offset="68%" stopColor="#d7ea63" />
              <stop offset="100%" stopColor="#c9f64f" />
            </linearGradient>
          </defs>
          <path d={ARC} fill="none" stroke="rgba(255,255,255,0.07)" strokeWidth="13" strokeLinecap="round" />
          <path
            d={ARC}
            fill="none"
            stroke="url(#moodGrad)"
            strokeWidth="13"
            strokeLinecap="round"
            pathLength="100"
            strokeDasharray={`${Math.max(score, 0.5)} 100`}
            style={{ transition: 'stroke-dasharray 700ms cubic-bezier(0.22,1,0.36,1)' }}
          />
          <circle cx={needle[0]} cy={needle[1]} r="8" fill="#05070a" stroke="#fff" strokeWidth="2.5" />
          <text x="40" y="177" textAnchor="middle" className="fill-slate-600" fontSize="9" fontWeight="600" letterSpacing="1.5">
            FEAR
          </text>
          <text x="240" y="177" textAnchor="middle" className="fill-slate-600" fontSize="9" fontWeight="600" letterSpacing="1.5">
            GREED
          </text>
        </svg>
        <div className="pointer-events-none absolute inset-x-0 bottom-[13%] flex flex-col items-center">
          <div className="flex items-baseline gap-1">
            <span className="mono text-[52px] font-semibold leading-none tracking-tight text-white">{score}</span>
            <span className="mono text-sm text-slate-500">/100</span>
          </div>
          <span className={`mt-2 inline-flex rounded-full border px-2.5 py-0.5 font-display text-[10.5px] font-bold tracking-[0.16em] ${chipTone}`}>
            {label}
          </span>
        </div>
      </div>

      <ul className="mt-4 grid gap-1.5 text-xs text-slate-400 sm:grid-cols-2">
        <li className="flex items-center gap-2">
          <span className="h-1 w-1 shrink-0 rounded-full bg-glow" />
          BTC <Pct value={summary.btc24} className="text-[11.5px]" /> 24h · <Pct value={summary.btc7d} className="text-[11.5px]" /> 7d
        </li>
        <li className="flex items-center gap-2">
          <span className="h-1 w-1 shrink-0 rounded-full bg-glow-2" />
          {summary.breadth}% of top coins up today
        </li>
        <li className="flex items-center gap-2">
          <span className="h-1 w-1 shrink-0 rounded-full bg-indigo-400" />
          Last hour <Pct value={summary.cap1h} className="text-[11.5px]" />
        </li>
        <li className="flex items-center gap-2">
          <span className="h-1 w-1 shrink-0 rounded-full bg-amber-400" />
          BTC dominance {summary.btcDominance.toFixed(1)}%
        </li>
      </ul>

      <div className="mt-5 border-t border-white/[0.06] pt-4">
        <div className="flex items-center justify-between">
          <span className="label">What sets the score</span>
          <span className="text-[10.5px] text-slate-600">0 = max fear · 100 = max greed</span>
        </div>
        <div className="mt-3 grid gap-x-6 gap-y-3.5 sm:grid-cols-2">
          {factors.map((f) => (
            <div key={f.key}>
              <div className="flex items-center justify-between gap-2 text-xs">
                <span className="truncate text-slate-300">
                  {f.label} <span className="text-slate-600">{f.weight}%</span>
                </span>
                <span className="mono shrink-0 text-[11.5px] text-slate-200">{f.value}</span>
              </div>
              <div className="mt-1.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                <div
                  className="h-full rounded-full transition-[width] duration-700"
                  style={{ width: `${Math.max(2, f.score)}%`, backgroundColor: barTone(f.score) }}
                />
              </div>
              <div className="mt-1 truncate text-[10.5px] text-slate-500">{f.note}</div>
            </div>
          ))}
        </div>
      </div>
    </section>
  )
}
