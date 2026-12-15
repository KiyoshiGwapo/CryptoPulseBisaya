import { useEffect, useState } from 'react'
import { Activity, RefreshCw } from 'lucide-react'
import { fmtClock, fmtPriceShort } from '../lib/format'
import { Pct } from './ui'

const NAV = [
  { label: 'Markets', href: '#markets' },
  { label: 'Heatmap', href: '#heatmap' },
  { label: 'Sentiment', href: '#sentiment' },
  { label: 'Movers', href: '#movers' },
  { label: 'News', href: '#news' },
]

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}

function StatusPill({ status }) {
  const map = {
    live: { text: 'LIVE', dot: 'bg-glow', ring: 'border-glow/25 bg-glow/[0.08] text-glow' },
    loading: { text: 'SYNCING', dot: 'bg-amber-400', ring: 'border-amber-400/25 bg-amber-400/[0.08] text-amber-300' },
    sample: { text: 'SAMPLE DATA', dot: 'bg-amber-400', ring: 'border-amber-400/25 bg-amber-400/[0.08] text-amber-300' },
  }
  const s = map[status] || map.sample
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold tracking-[0.14em] ${s.ring}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot} ${status === 'live' ? 'live-dot' : ''}`} />
      {s.text}
    </span>
  )
}

export function Header({ market, status, refreshing, refresh, onSelectCoin }) {
  const now = useClock()
  const utc = new Date(now.getTime() + now.getTimezoneOffset() * 60000)
  const tickerCoins = market.coins.slice(0, 16)

  return (
    <header className="sticky top-0 z-40">
      <div className="border-b border-white/[0.06] bg-void/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-4 sm:px-6 lg:px-8">
          <a href="#top" className="flex shrink-0 items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-glow to-glow-2 text-void shadow-[0_0_24px_-4px_rgba(201,246,79,0.55)]">
              <Activity size={18} strokeWidth={2.6} />
            </span>
            <span className="leading-none">
              <span className="block font-display text-[15px] font-bold tracking-tight text-white">
                CryptoPulse
              </span>
              <span className="mt-0.5 block text-[9.5px] font-semibold uppercase tracking-[0.28em] text-glow/80">
                Bisaya
              </span>
            </span>
          </a>

          <nav className="ml-4 hidden items-center gap-1 md:flex">
            {NAV.map((item) => (
              <a
                key={item.href}
                href={item.href}
                className="rounded-lg px-3 py-2 text-[13px] font-medium text-slate-400 transition hover:bg-white/[0.04] hover:text-white"
              >
                {item.label}
              </a>
            ))}
          </nav>

          <div className="ml-auto flex items-center gap-2.5">
            <span className="mono hidden text-[11px] text-slate-500 lg:inline-flex lg:items-center lg:gap-2">
              <span className="h-3 w-px bg-white/10" />
              LOCAL {fmtClock(now)}
              <span className="text-slate-700">/</span>
              UTC {fmtClock(utc)}
            </span>
            <StatusPill status={status} />
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              aria-label="Refresh market data"
              title="Refresh market data"
              className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-300 transition hover:border-glow/40 hover:text-glow disabled:opacity-60"
            >
              <RefreshCw size={15} className={refreshing ? 'spin-slow' : ''} />
            </button>
          </div>
        </div>
      </div>

      {/* Live ticker tape */}
      <div className="marquee overflow-hidden border-b border-white/[0.05] bg-black/30 backdrop-blur-md">
        <div className="marquee-track py-2">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 items-center" aria-hidden={copy === 1}>
              {tickerCoins.map((c) => (
                <button
                  key={`${copy}-${c.symbol}`}
                  type="button"
                  onClick={() => onSelectCoin(c.symbol)}
                  tabIndex={copy === 1 ? -1 : 0}
                  className="flex items-center gap-2 whitespace-nowrap px-4 text-xs transition hover:opacity-80"
                >
                  <span className="font-display text-[11px] font-bold tracking-wide text-slate-200">{c.symbol}</span>
                  <span className="mono text-[11.5px] text-slate-400">{fmtPriceShort(c.price)}</span>
                  <Pct value={c.change24h} className="text-[11px]" />
                  <span className="ml-2 h-1 w-1 rounded-full bg-white/10" />
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>
    </header>
  )
}
