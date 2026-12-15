import { fmtPct } from '../lib/format'
import { CoinChip, PanelHead } from './ui'

export function CrowdPanel({ market, className = '' }) {
  const { rows, avgLong, avgFunding } = market.crowd
  const leanLong = avgLong >= 50
  return (
    <section className={`panel p-5 sm:p-6 ${className}`}>
      <PanelHead
        label="Positioning · model"
        title="Crowd positioning"
        right={<span className="chip">Major coins</span>}
      />

      <div className="mt-4 grid grid-cols-2 gap-2">
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <div className="label">Avg long share</div>
          <div className="mono mt-1 text-lg font-semibold leading-none text-white">
            {avgLong}
            <span className="text-xs text-slate-500">%</span>
          </div>
        </div>
        <div className="rounded-xl border border-white/[0.06] bg-white/[0.02] px-3 py-2.5">
          <div className="label">Avg funding</div>
          <div className={`mono mt-1 text-lg font-semibold leading-none ${avgFunding >= 0 ? 'text-glow' : 'text-rose'}`}>
            {fmtPct(avgFunding, 1)}
            <span className="text-xs text-slate-500"> /yr</span>
          </div>
        </div>
      </div>

      <div className="mt-4 flex items-center gap-2 px-1 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-600">
        <span className="w-[74px]">Coin</span>
        <span className="flex-1">Short ← accounts → Long</span>
        <span className="w-[60px] text-right">Funding</span>
      </div>

      <div className="mt-1.5 space-y-2.5">
        {rows.map((r) => (
          <div key={r.symbol} className="flex items-center gap-2">
            <div className="flex w-[74px] shrink-0 items-center gap-2">
              <CoinChip coin={r} size="xs" />
              <span className="font-display text-[11.5px] font-bold tracking-wide text-white">{r.symbol}</span>
            </div>
            <div className="relative h-2.5 flex-1 overflow-hidden rounded-full bg-rose/25">
              <div
                className="h-full rounded-full bg-gradient-to-r from-glow/70 to-glow transition-[width] duration-700"
                style={{ width: `${r.longShare}%` }}
              />
              <span
                className="absolute top-0 h-full w-px bg-void/80"
                style={{ left: `${r.longShare}%` }}
              />
            </div>
            <span className="mono w-9 shrink-0 text-right text-[11.5px] text-slate-200">{r.longShare}%</span>
            <span className={`mono w-[60px] shrink-0 text-right text-[11px] ${r.funding >= 0 ? 'text-glow' : 'text-rose'}`}>
              {fmtPct(r.funding, 1)}
            </span>
          </div>
        ))}
      </div>

      <div className="mt-4 rounded-xl border border-white/[0.06] bg-white/[0.02] p-3.5">
        <div className="label">The crowd read</div>
        <p className="mt-1.5 text-xs leading-relaxed text-slate-400">
          {leanLong ? (
            <>
              About <span className="font-semibold text-white">{avgLong}%</span> of the model leans long while{' '}
              <span className="text-slate-200">BTC is {fmtPct(market.mood.summary.btc24)}</span> on the day. If price keeps
              sliding, crowded longs can be forced out and speed up the drop. This is a contrarian read, not a trade
              signal.
            </>
          ) : (
            <>
              Only about <span className="font-semibold text-white">{avgLong}%</span> of the model leans long while{' '}
              <span className="text-slate-200">BTC is {fmtPct(market.mood.summary.btc24)}</span> on the day. Short books
              are crowded, so a sharp bounce can squeeze late shorts. This is a contrarian read, not a trade signal.
            </>
          )}
        </p>
      </div>

      <p className="mt-4 border-t border-white/[0.06] pt-3 text-[10.5px] leading-relaxed text-slate-600">
        Model estimate built from 24h and 7d price momentum. It is not exchange account data and not a trade
        signal. Positive funding means crowded longs.
      </p>
    </section>
  )
}
