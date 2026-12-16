import { useEffect, useState } from 'react'
import { fmtClock, timeAgo } from '../lib/format'

export function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

export function streamLabel(stream) {
  if (stream?.state === 'live') return `${stream.provider} · live ticks`
  if (stream?.state === 'connecting') return 'Connecting…'
  return 'Off · polling every 60s'
}

export function LiveChip({ on, children }) {
  return (
    <span className="chip">
      <span className={`h-1.5 w-1.5 rounded-full ${on ? 'live-dot bg-glow' : 'bg-amber-400'}`} />
      {children}
    </span>
  )
}

/** Shared hero header for the secondary pages. */
export function PageHead({ badge, title, highlight, sub, updatedAt, stream, status, right }) {
  useNow(1000)
  const updated = updatedAt ? new Date(updatedAt) : null
  const streaming = stream?.state === 'live'

  return (
    <section className="relative overflow-hidden">
      <div className="grid-lines pointer-events-none absolute inset-0" />
      <div className="relative mx-auto max-w-[1440px] px-4 pb-8 pt-10 sm:px-6 sm:pt-12 lg:px-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-3xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] py-1 pl-1 pr-3 text-[11px] text-slate-400">
              <span className="inline-flex items-center rounded-full bg-glow/15 px-2.5 py-0.5 font-semibold text-glow">{badge}</span>
              {sub ? 'Live feed · updates every minute' : ''}
            </div>
            <h1 className="mt-5 font-display text-[34px] font-bold leading-[1.05] tracking-tight text-white sm:text-[42px] lg:text-[48px]">
              {title} {highlight && <span className="text-gradient">{highlight}</span>}
            </h1>
            {sub && <p className="mt-4 max-w-2xl text-[15px] leading-relaxed text-slate-400">{sub}</p>}
          </div>

          <div className="panel flex w-full max-w-sm shrink-0 flex-col gap-3 p-4 sm:p-5 lg:w-auto lg:min-w-[300px]">
            <div className="flex items-center justify-between gap-6">
              <div>
                <div className="label">Price stream</div>
                <div className="mt-1 flex items-center gap-2 font-display text-sm font-semibold text-white">
                  {streaming && <span className="live-dot h-1.5 w-1.5 rounded-full bg-glow" />}
                  <span className={streaming ? 'text-glow' : ''}>{streamLabel(stream)}</span>
                </div>
              </div>
              <div className="text-right">
                <div className="label">Updated</div>
                <div className="mono mt-1 text-sm text-slate-200" title={updated ? updated.toLocaleString() : ''}>
                  {updated ? fmtClock(updated, true) : '—'}
                  {updated && <span className="text-slate-500"> · {timeAgo(updatedAt)}</span>}
                </div>
              </div>
            </div>
            <div className="flex items-center justify-between gap-6 border-t border-white/[0.06] pt-3">
              <div className="label">Market data</div>
              <div className={`font-display text-[12.5px] font-semibold ${status === 'live' ? 'text-glow' : 'text-amber-300'}`}>
                {status === 'live' ? 'Live' : status === 'loading' ? 'Connecting…' : 'Sample'}
              </div>
            </div>
            {right}
          </div>
        </div>
      </div>
    </section>
  )
}
