import { useEffect } from 'react'
import { ExternalLink, Star, X } from 'lucide-react'
import { fmtPct, fmtPrice, fmtUsdCompact } from '../lib/format'
import { CoinChip, Pct, Sparkline } from './ui'

function Stat({ label, value, className = '' }) {
  return (
    <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3.5 py-3">
      <div className="label">{label}</div>
      <div className={`mono mt-1.5 text-[13.5px] font-medium text-slate-100 ${className}`}>{value}</div>
    </div>
  )
}

export function CoinDrawer({ coin, starred, onToggle, onClose }) {
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    document.addEventListener('keydown', onKey)
    const prev = document.body.style.overflow
    document.body.style.overflow = 'hidden'
    return () => {
      document.removeEventListener('keydown', onKey)
      document.body.style.overflow = prev
    }
  }, [onClose])

  if (!coin) return null

  const spark = coin.sparkline?.length ? coin.sparkline : [coin.price, coin.price]
  const hi = Math.max(...spark)
  const lo = Math.min(...spark)
  const color = coin.change7d >= 0 ? '#c9f64f' : '#fb7185'
  const volToCap = coin.marketCap ? (coin.volume24h / coin.marketCap) * 100 : 0

  return (
    <div className="fixed inset-0 z-50 flex justify-end" role="dialog" aria-modal="true" aria-label={`${coin.name} details`}>
      <button
        type="button"
        aria-label="Close details"
        onClick={onClose}
        className="fade-in absolute inset-0 cursor-default bg-black/70 backdrop-blur-sm"
      />

      <aside className="drawer-in thin-scroll relative h-full w-full max-w-md overflow-y-auto border-l border-white/10 bg-[#080b10] shadow-[-30px_0_80px_-20px_rgba(0,0,0,0.9)]">
        <div className="pointer-events-none absolute inset-x-0 top-0 h-56 opacity-60" style={{ background: `radial-gradient(320px 160px at 20% 0%, ${coin.color}2e, transparent 70%)` }} />

        <div className="relative p-5 sm:p-6">
          <div className="flex items-center justify-between">
            <span className="chip">
              <span className="mono text-slate-400">Rank</span>
              <span className="mono text-white">#{coin.rank}</span>
            </span>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close details"
              className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-300 transition hover:border-white/25 hover:text-white"
            >
              <X size={16} />
            </button>
          </div>

          <div className="mt-5 flex items-center gap-3.5">
            <CoinChip coin={coin} size="lg" />
            <div className="min-w-0">
              <h2 className="truncate font-display text-xl font-semibold tracking-tight text-white">{coin.name}</h2>
              <div className="mono mt-0.5 text-xs text-slate-500">{coin.symbol} · USD</div>
            </div>
          </div>

          <div className="mt-5">
            <div className="mono text-[34px] font-semibold leading-none tracking-tight text-white">{fmtPrice(coin.price)}</div>
            <div className="mt-3 flex flex-wrap items-center gap-2">
              <Pct value={coin.change24h} chip className="px-2 py-1 text-xs" />
              <span className="text-[11px] text-slate-500">24h</span>
              <span className="mx-1 h-3 w-px bg-white/10" />
              <Pct value={coin.change1h} className="text-xs" />
              <span className="text-[11px] text-slate-500">1h</span>
              <span className="mx-1 h-3 w-px bg-white/10" />
              <Pct value={coin.change7d} className="text-xs" />
              <span className="text-[11px] text-slate-500">7d</span>
            </div>
          </div>

          <div className="mt-5 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3.5">
            <div className="flex items-center justify-between text-[10.5px] text-slate-500">
              <span>
                7d high <span className="mono text-slate-300">{fmtPrice(hi)}</span>
              </span>
              <span>
                7d low <span className="mono text-slate-300">{fmtPrice(lo)}</span>
              </span>
            </div>
            <div className="mt-2">
              <Sparkline data={spark} width={400} height={160} color={color} strokeWidth={2} animate endDot className="h-auto w-full" />
            </div>
            <div className="mt-1 flex justify-between text-[10px] text-slate-600">
              <span>7 days ago</span>
              <span>Now</span>
            </div>
          </div>

          <div className="mt-4 grid grid-cols-2 gap-2.5">
            <Stat label="Market cap" value={fmtUsdCompact(coin.marketCap)} />
            <Stat label="Volume 24h" value={fmtUsdCompact(coin.volume24h)} />
            <Stat label="Volume / market cap" value={`${volToCap.toFixed(2)}%`} />
            <Stat label="7d range" value={`${fmtPct(((hi - lo) / lo) * 100, 1)}`} />
          </div>

          <div className="mt-5 flex flex-col gap-2.5">
            <button
              type="button"
              onClick={() => onToggle(coin.symbol)}
              className={`inline-flex items-center justify-center gap-2 rounded-xl border px-4 py-3 text-[13px] font-semibold transition ${
                starred
                  ? 'border-glow/35 bg-glow/10 text-glow hover:bg-glow/15'
                  : 'border-white/10 bg-white/[0.04] text-white hover:border-glow/40 hover:text-glow'
              }`}
            >
              <Star size={15} fill={starred ? 'currentColor' : 'none'} />
              {starred ? 'In your watchlist · remove' : 'Add to watchlist'}
            </button>
            <a
              href={`https://www.coingecko.com/en/coins/${coin.id}`}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[0.02] px-4 py-3 text-[13px] font-medium text-slate-300 transition hover:border-white/25 hover:text-white"
            >
              View on CoinGecko
              <ExternalLink size={14} />
            </a>
          </div>

          <p className="mt-4 text-[10.5px] leading-relaxed text-slate-600">
            Figures come from the current {coin.source === 'sample' ? 'sample' : 'live'} dataset. This is market
            information only, not financial advice.
          </p>
        </div>
      </aside>
    </div>
  )
}
