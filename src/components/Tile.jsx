/** Compact stat tile used by the secondary pages. */
export function StatTile({ label, value, sub, tone = 'default', className = '' }) {
  return (
    <div className={`rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4 transition hover:border-white/[0.12] hover:bg-white/[0.03] ${className}`}>
      <div className="label">{label}</div>
      <div className={`mono mt-2.5 text-[24px] font-semibold leading-none tracking-tight sm:text-[26px] ${tone === 'up' ? 'text-glow' : tone === 'down' ? 'text-rose' : tone === 'amber' ? 'text-amber-300' : 'text-white'}`}>
        {value}
      </div>
      {sub && <div className="mt-2 text-[11.5px] leading-relaxed text-slate-500">{sub}</div>}
    </div>
  )
}
