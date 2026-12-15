import { Activity, Coins, LineChart, PieChart } from 'lucide-react'
import { fmtUsdCompact } from '../lib/format'
import { Pct } from './ui'

function Tile({ label, icon: Icon, children }) {
  return (
    <div className="group relative flex h-full flex-col overflow-hidden rounded-[18px] border border-white/[0.06] bg-white/[0.022] p-4 transition hover:border-white/[0.12] hover:bg-white/[0.035] sm:p-5">
      <div className="flex items-center justify-between gap-2">
        <span className="label">{label}</span>
        <span className="grid h-7 w-7 place-items-center rounded-lg border border-white/[0.07] bg-white/[0.03] text-slate-400 transition group-hover:border-glow/30 group-hover:text-glow">
          <Icon size={14} />
        </span>
      </div>
      <div className="flex flex-1 flex-col justify-center pt-3">{children}</div>
    </div>
  )
}

export function StatTiles({ market }) {
  const { global: g, breadth } = market
  const btc = Math.max(0, Math.min(100, g.btcDominance || 0))
  const eth = Math.max(0, Math.min(100 - btc, g.ethDominance || 0))
  const rest = Math.max(0, 100 - btc - eth)

  return (
    <section className="grid gap-3 sm:grid-cols-2 lg:col-span-7">
      <Tile label="Total market cap" icon={Coins}>
        <div className="mt-3 flex flex-wrap items-end gap-2">
          <span className="mono text-[28px] font-semibold leading-none tracking-tight text-white sm:text-[32px]">
            {fmtUsdCompact(g.totalMcap)}
          </span>
          <Pct value={g.cap24} chip />
        </div>
        <p className="mt-3 text-[11.5px] text-slate-500">
          24h change is cap-weighted across {market.coins.length} tracked coins
        </p>
      </Tile>

      <Tile label="24h volume" icon={Activity}>
        <div className="mt-3 flex items-end gap-1.5">
          <span className="mono text-[28px] font-semibold leading-none tracking-tight text-white sm:text-[32px]">
            {fmtUsdCompact(g.totalVolume)}
          </span>
        </div>
        <div className="mt-3.5 h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
          <div
            className="h-full rounded-full bg-gradient-to-r from-glow-2 to-indigo-400 transition-[width] duration-700"
            style={{ width: `${Math.max(3, Math.min(100, g.volumeToMcap * 4))}%` }}
          />
        </div>
        <p className="mt-2.5 text-[11.5px] text-slate-500">
          {g.volumeToMcap.toFixed(1)}% of market cap changed hands today
        </p>
      </Tile>

      <Tile label="BTC dominance" icon={PieChart}>
        <div className="mt-3 flex items-end gap-2.5">
          <span className="mono text-[28px] font-semibold leading-none tracking-tight text-white sm:text-[32px]">
            {g.btcDominance.toFixed(1)}%
          </span>
          <span className="mono mb-0.5 text-xs text-slate-500">ETH {g.ethDominance.toFixed(1)}%</span>
        </div>
        <div className="mt-4 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
          <div className="rounded-full bg-glow transition-[width] duration-700" style={{ width: `${btc}%` }} />
          <div className="rounded-full bg-indigo-400 transition-[width] duration-700" style={{ width: `${eth}%` }} />
          <div className="rounded-full bg-white/15 transition-[width] duration-700" style={{ width: `${rest}%` }} />
        </div>
        <div className="mt-2.5 flex items-center gap-3 text-[11px] text-slate-500">
          <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-glow" />BTC</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-indigo-400" />ETH</span>
          <span className="inline-flex items-center gap-1.5"><span className="h-1.5 w-1.5 rounded-full bg-white/25" />Others</span>
        </div>
      </Tile>

      <Tile label="Breadth 24h" icon={LineChart}>
        <div className="mt-3 flex items-end gap-2.5">
          <span className="mono text-[28px] font-semibold leading-none tracking-tight text-white sm:text-[32px]">
            {breadth.pct}%
          </span>
          <span className="mb-0.5 text-xs text-slate-500">of coins are up</span>
        </div>
        <div className="mt-4 flex h-1.5 gap-0.5 overflow-hidden rounded-full">
          <div className="rounded-full bg-glow transition-[width] duration-700" style={{ width: `${breadth.pct}%` }} />
          <div className="rounded-full bg-rose/80 transition-[width] duration-700" style={{ width: `${100 - breadth.pct}%` }} />
        </div>
        <p className="mt-2.5 text-[11.5px] text-slate-500">
          <span className="text-glow">{breadth.advancing} up</span> · <span className="text-rose">{breadth.declining} down</span> today
        </p>
      </Tile>
    </section>
  )
}
