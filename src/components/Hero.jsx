import { useEffect, useState } from 'react'
import { RefreshCw, Zap } from 'lucide-react'
import { fmtClock, timeAgo } from '../lib/format'

function useNow(ms = 1000) {
  const [now, setNow] = useState(() => Date.now())
  useEffect(() => {
    const t = setInterval(() => setNow(Date.now()), ms)
    return () => clearInterval(t)
  }, [ms])
  return now
}

function streamLabel(stream) {
  if (stream?.state === 'live') return `${stream.provider} · live ticks`
  if (stream?.state === 'connecting') return 'Connecting…'
  return 'Off · polling every 60s'
}

export function Hero({ market, status, stream, refreshing, refresh }) {
  useNow(1000)
  const updated = new Date(market.updatedAt)
  const streaming = stream?.state === 'live'

  return (
    <section id="top" className="relative overflow-hidden">
      <div className="grid-lines pointer-events-none absolute inset-0" />
      <div className="relative mx-auto max-w-[1440px] px-4 pb-8 pt-10 sm:px-6 sm:pt-12 lg:px-8">
        <div className="flex flex-col gap-8 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <div className="inline-flex items-center gap-2 rounded-full border border-white/10 bg-white/[0.03] py-1 pl-1 pr-3 text-[11px] text-slate-400">
              <span className="inline-flex items-center gap-1 rounded-full bg-glow/15 px-2 py-0.5 font-semibold text-glow">
                <Zap size={11} />
                MARKETS
              </span>
              Top 100 coins · market mood · heatmap
            </div>
            <h1 className="mt-5 font-display text-[34px] font-bold leading-[1.05] tracking-tight text-white sm:text-5xl lg:text-[56px]">
              The whole market,
              <br />
              <span className="text-gradient">one clear pulse.</span>
            </h1>
            <p className="mt-4 max-w-xl text-[15px] leading-relaxed text-slate-400">
              Live prices, crowd mood, a cap-weighted heatmap and your own watchlist. Prices tick every second over a
              WebSocket stream, and market data, macro levels and headlines refresh every minute. Every panel moves with
              the same live feed.
            </p>
          </div>

          <div className="panel flex w-full max-w-sm shrink-0 flex-col gap-4 p-4 sm:p-5 lg:w-auto lg:min-w-[320px]">
            <div className="flex items-center justify-between gap-6">
              <div>
                <div className="label">Market data</div>
                <div className="mt-1 font-display text-sm font-semibold text-white">
                  {status === 'live' ? 'Live market feed' : status === 'loading' ? 'Connecting…' : 'Bundled sample'}
                </div>
              </div>
              <div className="text-right">
                <div className="label">Updated</div>
                <div className="mono mt-1 text-sm text-slate-200" title={updated.toLocaleString()}>
                  {fmtClock(updated, true)} <span className="text-slate-500">· {timeAgo(market.updatedAt)}</span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-between gap-6 border-t border-white/[0.06] pt-3.5">
              <div>
                <div className="label">Price stream</div>
                <div className="mt-1 flex items-center gap-2 font-display text-sm font-semibold text-white">
                  {streaming && <span className="live-dot h-1.5 w-1.5 rounded-full bg-glow" />}
                  <span className={streaming ? 'text-glow' : ''}>{streamLabel(stream)}</span>
                </div>
              </div>
              <div className="text-right">
                <div className="label">Macro · news</div>
                <div className="mt-1 font-display text-sm font-semibold text-white">
                  <span className={market.macroSource === 'live' ? 'text-glow' : 'text-amber-300'}>
                    {market.macroSource === 'live' ? 'Live' : 'Sample'}
                  </span>
                  <span className="text-slate-600"> · </span>
                  <span className={market.newsSource === 'live' ? 'text-glow' : 'text-amber-300'}>
                    {market.newsSource === 'live' ? 'Live' : 'Sample'}
                  </span>
                </div>
              </div>
            </div>

            <div className="h-1 overflow-hidden rounded-full bg-white/[0.06]">
              <div
                className="h-full w-full rounded-full bg-gradient-to-r from-glow via-glow-2 to-indigo-400 transition-opacity duration-500"
                style={{ opacity: status === 'live' ? 1 : 0.4 }}
              />
            </div>
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.04] px-4 py-2.5 text-[13px] font-semibold text-white transition hover:border-glow/40 hover:bg-glow/10 hover:text-glow disabled:opacity-60"
            >
              <RefreshCw size={14} className={refreshing ? 'spin-slow' : ''} />
              {refreshing ? 'Refreshing…' : 'Refresh now'}
            </button>
            {status !== 'live' && (
              <p className="text-[11px] leading-relaxed text-amber-300/80">
                Live market feed is not reachable right now. The page shows bundled sample data until the next
                successful refresh.
              </p>
            )}
          </div>
        </div>
      </div>
    </section>
  )
}
