import { fmtDateShort } from '../lib/format'

export function fmtHackAmount(n) {
  if (n == null || Number.isNaN(n)) return '—'
  if (n >= 1e6) return `$${(n / 1e6).toFixed(n >= 1e8 ? 1 : 2)}M`
  if (n >= 1000) return `$${Math.round(n).toLocaleString('en-US')}`
  return `$${Math.round(n)}`
}

/** Exploit table from DeFiLlama's hacks feed. */
export function HacksTable({ hacks, limit = 24 }) {
  if (!hacks?.items?.length) {
    return <p className="mt-4 text-sm text-slate-500">Exploit feed is not reachable right now. It comes back on the next refresh.</p>
  }
  const rows = hacks.items.slice(0, limit)
  return (
    <div className="thin-scroll mt-4 overflow-x-auto">
      <table className="w-full min-w-[560px] border-collapse text-left text-[12.5px]">
        <thead>
          <tr className="border-b border-white/[0.07] text-[10px] uppercase tracking-[0.14em] text-slate-500">
            <th className="py-2.5 pr-4 font-semibold">Date</th>
            <th className="py-2.5 pr-4 font-semibold">Protocol</th>
            <th className="py-2.5 pr-4 font-semibold">Technique</th>
            <th className="py-2.5 text-right font-semibold">Amount</th>
          </tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.id} className="border-b border-white/[0.04] transition hover:bg-white/[0.025]">
              <td className="mono whitespace-nowrap py-3 pr-4 text-[11.5px] text-slate-500">{fmtDateShort(r.date)}</td>
              <td className="py-3 pr-4 font-display text-[12.5px] font-semibold text-slate-100">
                {r.name}
                {r.chain && <span className="mono ml-2 text-[10.5px] font-normal text-slate-600">{r.chain}</span>}
              </td>
              <td className="py-3 pr-4 text-slate-400">{r.technique}</td>
              <td className="mono whitespace-nowrap py-3 text-right text-rose">{fmtHackAmount(r.amount)}</td>
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
