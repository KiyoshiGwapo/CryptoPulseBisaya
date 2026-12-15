import { useEffect, useMemo, useRef, useState } from 'react'
import { Plus, Search, Star, X } from 'lucide-react'
import { fmtPrice } from '../lib/format'
import { CoinChip, PanelHead, Pct, Sparkline } from './ui'

export function Watchlist({ market, watchlist, onToggle, onSelect }) {
  const [query, setQuery] = useState('')
  const [open, setOpen] = useState(false)
  const boxRef = useRef(null)

  useEffect(() => {
    const onDown = (e) => {
      if (boxRef.current && !boxRef.current.contains(e.target)) setOpen(false)
    }
    document.addEventListener('pointerdown', onDown)
    return () => document.removeEventListener('pointerdown', onDown)
  }, [])

  const bySymbol = useMemo(() => new Map(market.coins.map((c) => [c.symbol, c])), [market.coins])
  const watched = watchlist.map((s) => bySymbol.get(s)).filter(Boolean)

  const results = useMemo(() => {
    const q = query.trim().toLowerCase()
    if (!q) return []
    return market.coins
      .filter((c) => !watchlist.includes(c.symbol))
      .filter((c) => c.symbol.toLowerCase().includes(q) || c.name.toLowerCase().includes(q))
      .slice(0, 6)
  }, [query, market.coins, watchlist])

  const add = (symbol) => {
    onToggle(symbol)
    setQuery('')
    setOpen(false)
  }

  return (
    <section id="sentiment" className="panel flex flex-col p-5 sm:p-6 lg:col-span-7">
      <PanelHead
        label="Watchlist · 24h"
        title="Your watchlist"
        sub="Track the coins you care about. Click a row for the full picture."
        right={
          <div className="relative" ref={boxRef}>
            <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 transition focus-within:border-glow/40">
              <Search size={14} className="text-slate-500" />
              <input
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setOpen(true)
                }}
                onFocus={() => setOpen(true)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' && results[0]) add(results[0].symbol)
                  if (e.key === 'Escape') setOpen(false)
                }}
                placeholder="Add a coin…"
                aria-label="Search coins to add to watchlist"
                className="w-32 bg-transparent text-[13px] text-white outline-none placeholder:text-slate-500 sm:w-40"
              />
              {query && (
                <button type="button" onClick={() => setQuery('')} aria-label="Clear search" className="text-slate-500 hover:text-white">
                  <X size={13} />
                </button>
              )}
            </div>
            {open && query.trim() && (
              <div className="thin-scroll absolute right-0 top-[calc(100%+8px)] z-30 max-h-72 w-64 overflow-y-auto rounded-2xl border border-white/10 bg-[#0c1118] p-1.5 shadow-2xl shadow-black/60 fade-in">
                {results.length === 0 ? (
                  <p className="px-3 py-3 text-xs text-slate-500">No coins match “{query.trim()}”.</p>
                ) : (
                  results.map((c) => (
                    <button
                      key={c.symbol}
                      type="button"
                      onClick={() => add(c.symbol)}
                      className="flex w-full items-center gap-3 rounded-xl px-2.5 py-2 text-left transition hover:bg-white/[0.05]"
                    >
                      <CoinChip coin={c} size="sm" />
                      <span className="min-w-0 flex-1">
                        <span className="block truncate text-[13px] font-medium text-white">{c.name}</span>
                        <span className="mono block text-[10.5px] text-slate-500">{c.symbol}</span>
                      </span>
                      <Plus size={15} className="text-glow" />
                    </button>
                  ))
                )}
              </div>
            )}
          </div>
        }
      />

      {watched.length === 0 ? (
        <div className="mt-6 flex flex-1 flex-col items-center justify-center rounded-2xl border border-dashed border-white/10 px-4 py-12 text-center">
          <span className="grid h-11 w-11 place-items-center rounded-2xl bg-glow/10 text-glow">
            <Star size={18} />
          </span>
          <p className="mt-3 font-display text-sm font-semibold text-white">Your watchlist is empty</p>
          <p className="mt-1 max-w-xs text-xs leading-relaxed text-slate-500">
            Search above, or tap the star on any row in the market table to pin a coin here.
          </p>
          <button
            type="button"
            onClick={() => onToggle('BTC')}
            className="mt-4 rounded-xl border border-glow/30 bg-glow/10 px-3.5 py-2 text-xs font-semibold text-glow transition hover:bg-glow/20"
          >
            Add Bitcoin (BTC)
          </button>
        </div>
      ) : (
        <div className="mt-4 flex-1">
          <div className="hidden items-center gap-3 px-3 pb-2 text-[10px] font-semibold uppercase tracking-[0.16em] text-slate-600 sm:flex">
            <span className="w-[18px]" />
            <span className="flex-1">Coin</span>
            <span className="w-[104px] text-right">Last 7 days</span>
            <span className="w-[120px] text-right">Price · 24h</span>
          </div>
          <div className="divide-y divide-white/[0.045]">
            {watched.map((c) => (
              <div
                key={c.symbol}
                role="button"
                tabIndex={0}
                onClick={() => onSelect(c.symbol)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter' || e.key === ' ') {
                    e.preventDefault()
                    onSelect(c.symbol)
                  }
                }}
                className="group flex cursor-pointer items-center gap-3 rounded-xl px-3 py-2.5 transition hover:bg-white/[0.035] focus:bg-white/[0.035] focus:outline-none"
              >
                <button
                  type="button"
                  aria-label={`Remove ${c.name} from watchlist`}
                  title="Remove from watchlist"
                  onClick={(e) => {
                    e.stopPropagation()
                    onToggle(c.symbol)
                  }}
                  className="text-glow/70 transition hover:text-rose"
                >
                  <Star size={15} fill="currentColor" />
                </button>
                <CoinChip coin={c} size="sm" />
                <div className="min-w-0 flex-1">
                  <div className="truncate text-[13.5px] font-medium text-white">{c.name}</div>
                  <div className="mono text-[10.5px] text-slate-500">{c.symbol}</div>
                </div>
                <Sparkline
                  data={c.sparkline}
                  width={104}
                  height={32}
                  color={c.change7d >= 0 ? '#c9f64f' : '#fb7185'}
                  className="hidden shrink-0 sm:block"
                />
                <div className="w-[120px] shrink-0 text-right">
                  <div className="mono text-[13px] text-slate-100">{fmtPrice(c.price)}</div>
                  <Pct value={c.change24h} chip className="mt-1" />
                </div>
              </div>
            ))}
          </div>
        </div>
      )}
    </section>
  )
}
