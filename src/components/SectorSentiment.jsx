import { useMemo } from 'react'
import { LiveChip } from './PageHead'
import { Link } from './Link'
import { CATEGORY } from './NewsWire'

const ORDER = ['crypto', 'markets', 'macro', 'banking', 'tech', 'ai', 'security', 'world']
const LABEL = { ...Object.fromEntries(Object.entries(CATEGORY).map(([k, v]) => [k, v.label])), tech: 'Tech' }

function last24h(news) {
  const cutoff = Date.now() - 24 * 3600000
  return (news || []).filter((n) => !n.publishedAt || n.publishedAt >= cutoff)
}

/** Stacked long / neutral / short bar per sector, last 24h. */
export function SectorSentiment({ market }) {
  const rows = useMemo(() => {
    const day = last24h(market.news)
    return ORDER.map((c) => {
      const xs = day.filter((n) => (n.category || 'crypto') === c)
      if (!xs.length) return null
      const L = xs.filter((n) => n.sentiment === 'long').length
      const S = xs.filter((n) => n.sentiment === 'short').length
      return { c, n: xs.length, L, S, net: Math.round(((L - S) / xs.length) * 100) }
    }).filter(Boolean)
  }, [market.news])

  return (
    <section className="panel p-5 sm:p-6">
      <div className="flex items-start justify-between gap-3">
        <div>
          <div className="label">News sentiment by sector · last 24h</div>
          <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">Where the bias is</h2>
        </div>
        <LiveChip on={market.newsSource === 'live'}>{market.newsSource === 'live' ? 'Live' : 'Demo'}</LiveChip>
      </div>
      {rows.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">No headlines in the last 24 hours yet.</p>
      ) : (
        <div className="mt-3">
          {rows.map((r) => (
            <div key={r.c} className="grid grid-cols-[96px_1fr_44px] items-center gap-3 border-t border-dashed border-white/[0.07] py-2 text-[12.5px] first:border-t-0">
              <span className="text-slate-200">
                {LABEL[r.c] || r.c} <span className="mono text-[10.5px] text-slate-500">{r.n}</span>
              </span>
              <div className="flex h-1.5 overflow-hidden rounded-full bg-white/[0.06]">
                <i className="bg-glow" style={{ width: `${(r.L / r.n) * 100}%` }} />
                <i className="bg-slate-600/60" style={{ width: `${((r.n - r.L - r.S) / r.n) * 100}%` }} />
                <i className="bg-rose" style={{ width: `${(r.S / r.n) * 100}%` }} />
              </div>
              <span className={`mono text-right text-[11px] font-semibold ${r.net > 5 ? 'text-glow' : r.net < -5 ? 'text-rose' : 'text-slate-500'}`}>
                {r.net > 0 ? '+' : ''}{r.net}
              </span>
            </div>
          ))}
        </div>
      )}
    </section>
  )
}

/** Most-mentioned coins in the last 24h; dot colour is net bias. Clicking opens News filtered to that asset. */
export function MostMentioned({ market }) {
  const items = useMemo(() => {
    const m = new Map()
    for (const n of last24h(market.news)) {
      for (const a of n.assets || n.tags || []) {
        if (!/^[A-Z0-9]{2,6}$/.test(a) || ['CRYPTO', 'TECH', 'MACRO', 'WORLD', 'BANKS', 'AI', 'CVE', 'CHIPS'].includes(a)) continue
        const r = m.get(a) || { a, n: 0, net: 0 }
        r.n++
        r.net += n.sentiment === 'long' ? 1 : n.sentiment === 'short' ? -1 : 0
        m.set(a, r)
      }
    }
    return [...m.values()].sort((x, y) => y.n - x.n).slice(0, 16)
  }, [market.news])

  return (
    <section className="panel p-5 sm:p-6">
      <div className="label">Most mentioned · 24h · colour = net bias</div>
      <div className="mt-3 flex flex-wrap gap-2">
        {items.length === 0 && <span className="text-sm text-slate-500">No data.</span>}
        {items.map((r) => {
          const bias = r.net / r.n
          const dot = bias > 0.15 ? 'bg-glow' : bias < -0.15 ? 'bg-rose' : 'bg-slate-500'
          return (
            <Link
              key={r.a}
              to={`/news?asset=${encodeURIComponent(r.a)}`}
              className="mono inline-flex items-center gap-1.5 rounded-lg border border-white/[0.08] bg-white/[0.03] px-2.5 py-1 text-[12px] text-slate-200 transition hover:border-glow/40 hover:text-glow"
            >
              <i className={`h-2 w-2 rounded-full ${dot}`} />
              {r.a}
              <span className="text-[10.5px] text-slate-500">{r.n}</span>
            </Link>
          )
        })}
      </div>
    </section>
  )
}
