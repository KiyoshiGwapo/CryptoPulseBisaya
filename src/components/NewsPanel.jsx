import { ExternalLink } from 'lucide-react'
import { PanelHead } from './ui'
import { Link } from './Link'
import { NewsThumb } from './NewsWire'

const SENTIMENT = {
  long: { label: 'LONG', cls: 'border-glow/25 bg-glow/10 text-glow' },
  short: { label: 'SHORT', cls: 'border-rose/25 bg-rose/10 text-rose' },
  neutral: { label: 'NEUTRAL', cls: 'border-white/10 bg-white/[0.04] text-slate-400' },
}

function ago(item) {
  const mins = item.publishedAt
    ? Math.max(1, Math.round((Date.now() - item.publishedAt) / 60000))
    : (item.minutesAgo ?? 0)
  if (mins < 60) return `${mins}m ago`
  const h = Math.floor(mins / 60)
  if (h < 48) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

export function NewsPanel({ market }) {
  const live = market.newsSource === 'live'
  const provider = market.newsProvider
  const items = (market.news || []).filter((n) => (n.category || 'crypto') === 'crypto' || n.impact).slice(0, 10)

  return (
    <section id="news" className="panel scroll-mt-28 p-5 sm:p-6">
      <PanelHead
        label="Newswire"
        title="Headlines that touch your watchlist"
        sub={
          live
            ? `Latest headlines from public RSS feeds (${provider || 'Cointelegraph, Decrypt and more'}). Sentiment tags come from a simple keyword model.`
            : 'Demo headlines with simple keyword sentiment tags. Live headlines return when the feed is reachable.'
        }
        right={
          <div className="flex items-center gap-3">
            <span className="chip">
              <span className={`h-1.5 w-1.5 rounded-full ${live ? 'live-dot bg-glow' : 'bg-amber-400'}`} />
              {live ? 'Live RSS' : 'Demo feed'}
            </span>
            <Link to="/news" className="text-[12px] font-semibold text-glow hover:underline">
              All news →
            </Link>
          </div>
        }
      />
      <div className="mt-5 grid gap-x-8">
        {items.map((n) => {
          const tag = SENTIMENT[n.sentiment] || SENTIMENT.neutral
          return (
            <article
              key={n.id}
              className="group border-b border-white/[0.055] py-4 first:border-t first:border-white/[0.055] "
            >
              <div className="flex gap-3.5">
              <NewsThumb item={n} />
              <div className="min-w-0 flex-1">
              <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
                <span className="font-semibold uppercase tracking-[0.14em] text-slate-400">{n.source}</span>
                <span className="h-0.5 w-0.5 rounded-full bg-slate-700" />
                <span>{ago(n)}</span>
                <span className={`ml-auto inline-flex rounded-full border px-2 py-0.5 text-[9.5px] font-bold tracking-[0.12em] ${tag.cls}`}>
                  {tag.label}
                </span>
              </div>
              <h3 className="mt-2 font-display text-[14.5px] font-medium leading-snug text-slate-100 transition group-hover:text-glow">
                {n.link ? (
                  <a href={n.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1.5">
                    <span>{n.title}</span>
                    <ExternalLink size={12} className="mt-1 shrink-0 text-slate-500 group-hover:text-glow" />
                  </a>
                ) : (
                  n.title
                )}
              </h3>
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {(n.tags || []).map((t) => (
                  <span key={t} className="mono rounded-md border border-white/[0.07] bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-slate-400">
                    {t}
                  </span>
                ))}
              </div>
              </div>
              </div>
            </article>
          )
        })}
      </div>
    </section>
  )
}
