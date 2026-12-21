import { useMemo } from 'react'
import { ExternalLink } from 'lucide-react'
import { LiveChip } from './PageHead'
import { Link } from './Link'
import { ago } from './NewsWire'

/**
 * Overview "News mood": the top 3 live headlines of the last 24 h with a
 * BULLISH / BEARISH / NEUTRAL tag from the same keyword model as the News page.
 * One glance shows what the news says about the market right now.
 */

const MOOD = {
  long: { label: 'BULLISH', cls: 'border-glow/30 bg-glow/10 text-glow' },
  short: { label: 'BEARISH', cls: 'border-rose/30 bg-rose/10 text-rose' },
  neutral: { label: 'NEUTRAL', cls: 'border-white/10 bg-white/[0.04] text-slate-300' },
}

export function MarketMoodNews({ market }) {
  const { top, mood } = useMemo(() => {
    const now = Date.now()
    const news = (market.news || []).filter((n) => n && n.title && (!n.publishedAt || n.publishedAt > now - 24 * 3600000))
    const long = news.filter((n) => n.sentiment === 'long').length
    const short = news.filter((n) => n.sentiment === 'short').length
    const total = news.length || 1
    const net = Math.round(((long - short) / total) * 100)
    const label = net > 5 ? 'long' : net < -5 ? 'short' : 'neutral'
    const sorted = news.slice().sort((a, b) => {
      const ai = a.impact ? 1 : 0
      const bi = b.impact ? 1 : 0
      const ac = a.assets?.length ? 1 : 0
      const bc = b.assets?.length ? 1 : 0
      return bi - ai || bc - ac || (b.publishedAt || 0) - (a.publishedAt || 0)
    })
    return {
      top: sorted.slice(0, 3),
      mood: { long, short, neutral: news.length - long - short, total: news.length, net, label },
    }
  }, [market.news])

  const read = MOOD[mood.label]
  const live = market.newsSource === 'live'

  return (
    <section className="panel p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="label">News mood · top 3 live headlines</div>
          <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">What the news says right now</h2>
        </div>
        <div className="flex items-center gap-2">
          <span className={`mono inline-flex rounded-full border px-3 py-1 text-[11px] font-bold tracking-[0.1em] ${read.cls}`}>{read.label}</span>
          <LiveChip on={live}>{live ? 'Live RSS · every minute' : 'News feed'}</LiveChip>
        </div>
      </div>
      <p className="mt-2 text-[11.5px] text-slate-500">
        {mood.long} bullish · {mood.short} bearish · {mood.neutral} neutral of {mood.total} headlines in 24 h. Keyword read, not advice.
      </p>

      {top.length > 0 ? (
        <ol className="mt-4 grid gap-3 md:grid-cols-3">
          {top.map((n, i) => {
            const m = MOOD[n.sentiment] || MOOD.neutral
            return (
              <li key={n.id} className="flex flex-col rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3.5">
                <div className="flex items-center gap-2 text-[10.5px] text-slate-500">
                  <span className="mono font-semibold text-slate-600">#{i + 1}</span>
                  <span className={`mono inline-flex rounded-full border px-2 py-0.5 text-[9.5px] font-bold tracking-[0.12em] ${m.cls}`}>{m.label}</span>
                  <span className="ml-auto">{ago(n.publishedAt)}</span>
                </div>
                <a
                  href={n.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group mt-2 inline-flex items-start gap-1.5 font-display text-[13px] font-medium leading-snug text-slate-100 transition hover:text-glow"
                >
                  <span>{n.title}</span>
                  <ExternalLink size={11} className="mt-1 shrink-0 text-slate-500" />
                </a>
                <div className="mt-auto pt-2 text-[10.5px] text-slate-500">
                  {n.source}
                  {n.assets?.length ? ` · ${n.assets.slice(0, 3).join(' ')}` : ''}
                  {n.impact ? ' · high impact' : ''}
                </div>
              </li>
            )
          })}
        </ol>
      ) : (
        <p className="mt-4 text-xs text-slate-500">No headlines in the last 24 hours yet. The feed refreshes every minute.</p>
      )}

      <div className="mt-3 text-right">
        <Link to="/news" className="text-[11.5px] text-slate-400 transition hover:text-glow">
          All news →
        </Link>
      </div>
    </section>
  )
}
