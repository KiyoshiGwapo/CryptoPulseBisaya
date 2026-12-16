import { fmtPct, fmtPriceShort } from '../lib/format'
import { CoinChip, PanelHead } from './ui'

function cellBackground(pct) {
  const v = Math.abs(pct ?? 0)
  const t = Math.min(1, v / 8)
  if (pct >= 0) return `rgba(163, 230, 53, ${(0.07 + t * 0.4).toFixed(3)})`
  return `rgba(251, 113, 133, ${(0.07 + t * 0.48).toFixed(3)})`
}

function spanFor(ratio) {
  if (ratio >= 0.2) return { col: 2, row: 2 }
  if (ratio >= 0.055) return { col: 2, row: 1 }
  return { col: 1, row: 1 }
}

export function Heatmap({ market, onSelect }) {
  const cells = market.coins
    .slice()
    .sort((a, b) => b.marketCap - a.marketCap)
    .slice(0, 50)
  const max = cells[0]?.marketCap || 1

  return (
    <section id="heatmap" className="panel scroll-mt-28 p-5 sm:p-6">
      <PanelHead
        label="Heatmap · top 50"
        title="Market heatmap"
        sub="Cell size follows market cap. Color follows the 24h move. Click a cell for details."
        right={
          <div className="flex items-center gap-2">
            <span className="mono text-[10px] text-slate-500">−10%</span>
            <div
              className="h-2 w-28 rounded-full sm:w-36"
              style={{
                background:
                  'linear-gradient(90deg, rgba(251,113,133,0.95), rgba(251,113,133,0.12) 45%, rgba(255,255,255,0.08) 50%, rgba(163,230,53,0.12) 55%, rgba(163,230,53,0.95))',
              }}
            />
            <span className="mono text-[10px] text-slate-500">+10%</span>
          </div>
        }
      />

      <div className="mt-5 grid auto-rows-[56px] grid-flow-dense grid-cols-4 gap-1 sm:grid-cols-6 sm:auto-rows-[62px] lg:grid-cols-8">
        {cells.map((c) => {
          const { col, row } = spanFor(c.marketCap / max)
          const big = col === 2 && row === 2
          return (
            <button
              key={c.symbol}
              type="button"
              onClick={() => onSelect(c.symbol)}
              title={`${c.name} · ${fmtPriceShort(c.price)} · ${fmtPct(c.change24h)} 24h`}
              style={{
                gridColumn: `span ${col} / span ${col}`,
                gridRow: `span ${row} / span ${row}`,
                backgroundColor: cellBackground(c.change24h),
              }}
              className={`group relative flex flex-col justify-between overflow-hidden rounded-lg border border-white/[0.05] p-1.5 text-left transition duration-200 hover:z-10 hover:border-white/30 hover:brightness-125 focus:outline-none focus-visible:border-white/50 sm:p-2 ${
                big ? 'col-span-2' : ''
              }`}
            >
              {big ? (
                <>
                  <span className="flex items-center gap-2">
                    <CoinChip coin={c} size="md" />
                    <span className="font-display text-[15px] font-bold leading-none tracking-tight text-white">
                      {c.symbol}
                    </span>
                  </span>
                  <span className="min-w-0">
                    <span className="mono block text-[13px] font-medium leading-tight text-white/90">
                      {fmtPct(c.change24h)}
                    </span>
                    <span className="mono block truncate text-[10px] leading-tight text-white/55">
                      {fmtPriceShort(c.price)}
                    </span>
                    <span className="mt-0.5 hidden truncate text-[10px] leading-tight text-white/45 sm:block">
                      {c.name}
                    </span>
                  </span>
                </>
              ) : (
                <>
                  <span className="flex min-w-0 items-center gap-1.5">
                    <CoinChip coin={c} size="xxs" />
                    <span className="truncate font-display text-[11px] font-bold leading-none tracking-tight text-white">
                      {c.symbol}
                    </span>
                  </span>
                  <span className="mono block text-[10px] font-medium leading-none text-white/80">
                    {fmtPct(c.change24h)}
                  </span>
                </>
              )}
            </button>
          )
        })}
      </div>
    </section>
  )
}
