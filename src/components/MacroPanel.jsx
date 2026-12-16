import { fmtPct } from '../lib/format'
import { PanelHead } from './ui'

export function MacroPanel({ market }) {
  const live = market.macroSource === 'live'
  const provider = market.macroProvider || 'Yahoo Finance'

  return (
    <section className="panel p-5 sm:p-6">
      <PanelHead
        label="Macro · cross-asset"
        title="The world around crypto"
        right={
          <span className="chip">
            <span className={`h-1.5 w-1.5 rounded-full ${live ? 'live-dot bg-glow' : 'bg-amber-400'}`} />
            {live ? `Live · ${provider}` : '5d change · sample'}
          </span>
        }
      />
      <div className="mt-4 grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-6">
        {market.macro.map((m) => {
          const up = m.change >= 0
          return (
            <div
              key={m.label}
              className="rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3.5 transition hover:border-white/[0.12] hover:bg-white/[0.035]"
            >
              <div className="text-[10.5px] font-semibold uppercase tracking-[0.14em] text-slate-500">{m.label}</div>
              <div className="mono mt-2 text-lg font-semibold leading-none tracking-tight text-white">{m.value}</div>
              <div className={`mono mt-2 text-[11.5px] ${up ? 'text-glow' : 'text-rose'}`}>{fmtPct(m.change)}</div>
            </div>
          )
        })}
      </div>
      <p className="mt-3 text-[10.5px] text-slate-600">
        {live
          ? `Index, dollar, yield, gold and oil levels come from ${provider} and refresh every minute. Percent shows the 5-day change.`
          : 'Index, dollar, yield, gold and oil levels are a static sample snapshot. They are not part of the live feed right now.'}
      </p>
    </section>
  )
}
