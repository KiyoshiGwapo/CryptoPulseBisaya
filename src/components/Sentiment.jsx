import { fmtDateShort } from '../lib/format'
import { avg, fngTone, TONE } from '../lib/market'
import { PanelHead } from './ui'

export function Sentiment({ market }) {
  const series = market.fearGreed
  const now = market.fngNow
  const prev = series.length > 1 ? series[series.length - 2].value : now
  const avg30 = Math.round(avg(series.map((d) => d.value)))
  const nowTone = fngTone(now)
  const color = TONE[nowTone.tone]
  const diff = Math.round(now - prev)

  // Zoom the axis to the visible window so calm or fearful weeks stay readable.
  const peak = series.length ? Math.max(...series.map((d) => d.value)) : 100
  const axisMax = Math.max(25, Math.min(100, Math.ceil((peak * 1.15) / 5) * 5))
  const ticks = [1, 0.75, 0.5, 0.25, 0].map((f) => Math.round(axisMax * f))

  return (
    <section className="panel flex flex-col p-5 sm:p-6 lg:col-span-5">
      <PanelHead
        label="Fear & Greed · 30 days"
        title="Crowd sentiment"
        right={
          <div className="text-right">
            <div className="mono text-3xl font-semibold leading-none tracking-tight" style={{ color }}>
              {Math.round(now)}
            </div>
            <div className="mt-1 text-[11px] font-medium" style={{ color }}>
              {nowTone.label}
            </div>
          </div>
        }
      />

      <div className="mt-6 flex min-h-[190px] flex-1 flex-col">
        <div className="relative flex-1">
          <div className="pointer-events-none absolute inset-0 ml-7 flex flex-col justify-between">
            {ticks.map((v) => (
              <div key={v} className="flex items-center gap-2">
                <span className="mono w-5 text-right text-[9px] leading-none text-slate-600">{v}</span>
                <span className="h-px flex-1 bg-white/[0.05]" />
              </div>
            ))}
          </div>
          <div className="absolute inset-0 ml-7 flex items-end gap-[3px] sm:gap-1">
            {series.map((d, i) => {
              const isLast = i === series.length - 1
              const c = TONE[fngTone(d.value).tone]
              const h = Math.max(3, Math.min(100, (d.value / axisMax) * 100))
              return (
                <div
                  key={d.timestamp ?? i}
                  className="group relative flex h-full flex-1 items-end"
                  title={`${fmtDateShort(d.timestamp)} · ${d.value} (${fngTone(d.value).label})`}
                >
                  <div
                    className={`w-full rounded-t-[3px] transition-all duration-500 ${
                      isLast ? 'ring-1 ring-white/45' : 'opacity-65 group-hover:opacity-100'
                    }`}
                    style={{
                      height: `${h}%`,
                      backgroundColor: c,
                      opacity: isLast ? 1 : undefined,
                    }}
                  />
                </div>
              )
            })}
          </div>
        </div>
        <div className="ml-7 mt-2 flex items-center justify-between text-[10px] text-slate-600">
          <span>{series.length ? fmtDateShort(series[0].timestamp) : ''}</span>
          <span>30 days</span>
          <span>Today</span>
        </div>
      </div>

      <div className="mt-5 grid grid-cols-3 gap-2">
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <div className="label">Today</div>
          <div className="mono mt-1 flex items-center gap-1.5 text-base font-semibold text-white">
            {Math.round(now)}
            <span className="text-[11px] font-medium" style={{ color }}>
              {nowTone.label.split(' ')[0]}
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <div className="label">Yesterday</div>
          <div className="mono mt-1 text-base font-semibold text-white">
            {Math.round(prev)}
            <span className={`ml-1.5 text-[11px] ${diff >= 0 ? 'text-glow' : 'text-rose'}`}>
              {diff >= 0 ? '+' : '−'}
              {Math.abs(diff)}
            </span>
          </div>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <div className="label">30d avg</div>
          <div className="mono mt-1 text-base font-semibold text-white">{avg30}</div>
        </div>
      </div>

      <div className="mt-4">
        <div
          className="relative h-1.5 rounded-full"
          style={{
            background: `linear-gradient(90deg, ${TONE.rose}, ${TONE.amber} 35%, ${TONE.slate} 50%, ${TONE.lime} 75%, #e4ff8a)`,
          }}
        >
          <span
            className="absolute top-1/2 h-3.5 w-3.5 -translate-x-1/2 -translate-y-1/2 rounded-full border-2 border-void bg-white shadow-[0_0_0_2px_rgba(255,255,255,0.35)] transition-[left] duration-700"
            style={{ left: `${Math.max(2, Math.min(98, now))}%` }}
          />
        </div>
        <div className="mt-2 flex justify-between text-[10px] text-slate-600">
          <span>Extreme fear</span>
          <span>Neutral</span>
          <span>Extreme greed</span>
        </div>
      </div>
      <p className="mt-3 text-[10.5px] leading-relaxed text-slate-600">
        Source: Alternative.me Fear &amp; Greed Index (0–100, sample series when offline). The chart axis tops at{' '}
        <span className="mono">{axisMax}</span> to fit this window.
      </p>
    </section>
  )
}
