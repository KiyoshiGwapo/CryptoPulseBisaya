import { TrendingDown, TrendingUp } from 'lucide-react'
import { fmtPriceShort } from '../lib/format'
import { CoinChip, PanelHead, Pct } from './ui'

function MoverList({ title, icon: Icon, tone, coins, empty, onSelect }) {
  return (
    <div>
      <div className="flex items-center gap-2 px-1 pb-1.5">
        <span className={`grid h-6 w-6 place-items-center rounded-lg ${tone === 'up' ? 'bg-glow/10 text-glow' : 'bg-rose/10 text-rose'}`}>
          <Icon size={13} />
        </span>
        <span className="font-display text-xs font-semibold text-white">{title}</span>
        <span className="ml-auto text-[10.5px] text-slate-600">Top 100 · 24h</span>
      </div>
      {coins.length === 0 ? (
        <p className="px-2 py-3 text-xs text-slate-500">{empty}</p>
      ) : (
        <div className="divide-y divide-white/[0.04]">
          {coins.map((c) => (
            <button
              key={c.symbol}
              type="button"
              onClick={() => onSelect(c.symbol)}
              className="flex w-full items-center gap-2.5 rounded-xl px-2 py-2 text-left transition hover:bg-white/[0.04]"
            >
              <CoinChip coin={c} size="xs" />
              <span className="min-w-0 flex-1">
                <span className="block font-display text-[11.5px] font-bold leading-tight tracking-wide text-white">{c.symbol}</span>
                <span className="block truncate text-[10.5px] leading-tight text-slate-500">{c.name}</span>
              </span>
              <span className="mono text-[11.5px] text-slate-300">{fmtPriceShort(c.price)}</span>
              <Pct value={c.change24h} chip className="w-[68px] justify-center" />
            </button>
          ))}
        </div>
      )}
    </div>
  )
}

export function Movers({ market, onSelect, className = '' }) {
  return (
    <section className={`panel p-5 sm:p-6 ${className}`}>
      <PanelHead label="Movers · 24h" title="Today's biggest swings" />
      <div className="mt-4 flex flex-col gap-4">
        <MoverList
          title="Top gainers"
          icon={TrendingUp}
          tone="up"
          coins={market.gainers}
          empty="No gainers in the green right now."
          onSelect={onSelect}
        />
        <div className="h-px bg-white/[0.06]" />
        <MoverList
          title="Top losers"
          icon={TrendingDown}
          tone="down"
          coins={market.losers}
          empty="No losers in the red right now."
          onSelect={onSelect}
        />
      </div>
    </section>
  )
}
