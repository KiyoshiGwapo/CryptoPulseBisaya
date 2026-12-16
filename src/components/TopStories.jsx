import { useMemo } from 'react'
import { ExternalLink } from 'lucide-react'
import { LiveChip } from './PageHead'
import { Link } from './Link'
import { NewsThumb, SentimentBadge, ago, CATEGORY } from './NewsWire'

function marketRead(market) {
  const day = (market.news || []).filter((n) => !n.publishedAt || n.publishedAt > Date.now() - 24 * 3600000)
  const L = day.filter((n) => n.sentiment === 'long').length
  const S = day.filter((n) => n.sentiment === 'short').length
  const fng = market.fngNow ?? market.mood?.score ?? null
  const btc24 = market.mood?.summary?.btc24 ?? 0
  let score = (day.length ? (L - S) / day.length : 0) * 2 + Math.max(-1, Math.min(1, btc24 / 4)) + (fng != null ? (fng - 50) / 50 : 0)
  const call = score > 0.5 ? 'BULLISH' : score < -0.5 ? 'BEARISH' : 'NEUTRAL'
  const parts = [`${L} long vs ${S} short of ${day.length} headlines in 24h`]
  if (Number.isFinite(btc24)) parts.push(`BTC ${btc24 >= 0 ? '+' : ''}${btc24.toFixed(1)}% 24h`)
  if (fng != null) parts.push(`mood ${Math.round(fng)}/100`)
  return { call, text: parts.join(' · ') }
}

/** Most-covered high-impact stories of the last 24h plus a transparent rule-based read (no AI). */
export function TopStories({ market }) {
  const read = useMemo(() => marketRead(market), [market])
  const stories = useMemo(() => {
    const hl = market.highlights?.items || []
    const day = Date.now() - 24 * 3600000
    const recent = hl.filter((h) => h.publishedAt >= day)
    const pool = (recent.length >= 3 ? recent : hl).slice(0, 5)
    if (pool.length) return pool
    return (market.news || []).filter((n) => n.impact).slice(0, 5)
  }, [market.highlights, market.news])

  const tone = read.call === 'BULLISH' ? 'text-glow border-glow/30 bg-glow/10' : read.call === 'BEARISH' ? 'text-rose border-rose/30 bg-rose/10' : 'text-slate-300 border-white/15 bg-white/[0.05]'
  const lead = stories[0]
  const rest = stories.slice(1)

  return (
    <section className="panel p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="label">Top stories &amp; market read</div>
          <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">Most covered, high impact</h2>
        </div>
        <div className="flex items-center gap-2">
          <span className={`mono inline-flex rounded-full border px-3 py-1 text-[11px] font-bold tracking-[0.1em] ${tone}`}>{read.call}</span>
          <LiveChip on={market.newsSource === 'live'}>
            <Link to="/highlights" className="hover:text-glow">All highlights →</Link>
          </LiveChip>
        </div>
      </div>
      <p className="mt-2 text-[11.5px] text-slate-500">Rule-based read from headline bias, BTC move and the mood index. Not AI, not advice. {read.text}.</p>

      {lead && (
        <div className="mt-4 grid gap-4 lg:grid-cols-12">
          <a href={lead.link} target="_blank" rel="noopener noreferrer" className="group lg:col-span-6">
            <NewsThumb item={lead} className="h-48 w-full sm:h-56" />
            <div className="mt-3 flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
              <span className="font-semibold uppercase tracking-[0.14em] text-slate-400">{lead.source}</span>
              <span>{ago(lead.publishedAt)}</span>
              {CATEGORY[lead.category] && <span className={`rounded-md border px-1.5 py-0.5 text-[9.5px] font-semibold ${CATEGORY[lead.category].cls}`}>{CATEGORY[lead.category].label}</span>}
              {lead.coverage > 1 && <span className="text-glow">{lead.coverage} outlets</span>}
              <span className="ml-auto"><SentimentBadge value={lead.sentiment} /></span>
            </div>
            <h3 className="mt-2 font-display text-[17px] font-semibold leading-snug text-white transition group-hover:text-glow">{lead.title}</h3>
          </a>
          <ol className="divide-y divide-white/[0.05] lg:col-span-6">
            {rest.map((n) => (
              <li key={n.id} className="group flex gap-3 py-3 first:pt-0">
                <NewsThumb item={n} className="h-[64px] w-[96px]" />
                <div className="min-w-0">
                  <a href={n.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1.5 font-display text-[13px] font-medium leading-snug text-slate-100 transition group-hover:text-glow">
                    <span>{n.title}</span>
                    <ExternalLink size={11} className="mt-1 shrink-0 text-slate-500" />
                  </a>
                  <div className="mt-1 flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
                    <span>{n.source}</span>
                    <span>{ago(n.publishedAt)}</span>
                    {n.coverage > 1 && <span className="text-glow">{n.coverage} outlets</span>}
                  </div>
                </div>
              </li>
            ))}
          </ol>
        </div>
      )}
      {!lead && <p className="mt-4 text-sm text-slate-500">No stories yet. They appear when the news feed loads.</p>}
    </section>
  )
}
