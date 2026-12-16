import { useMemo } from 'react'
import { ExternalLink } from 'lucide-react'
import { PageHead, LiveChip, useNow } from '../components/PageHead'
import { CATEGORY, SentimentBadge, NewsThumb, ago } from '../components/NewsWire'
import { fmtPhtDateTime } from '../lib/format'

export function HighlightsPage({ market, status, stream }) {
  useNow(30000)
  const hl = market.highlights
  const items = hl?.items || []

  const stats = useMemo(() => {
    const tags = new Map()
    const outlets = new Map()
    const sentiment = { long: 0, short: 0, neutral: 0 }
    for (const n of market.news) {
      for (const t of n.tags || []) tags.set(t, (tags.get(t) || 0) + 1)
      if (n.source) outlets.set(n.source, (outlets.get(n.source) || 0) + 1)
      sentiment[n.sentiment] = (sentiment[n.sentiment] || 0) + 1
    }
    return {
      tags: [...tags.entries()].sort((a, b) => b[1] - a[1]).slice(0, 16),
      outlets: [...outlets.entries()].sort((a, b) => b[1] - a[1]),
      sentiment,
    }
  }, [market.news])

  return (
    <>
      <PageHead
        badge="HIGHLIGHTS"
        title="Highlights"
        highlight="this week."
        sub="The stories with the most outlet coverage over the last 7 days. Related headlines are grouped by shared topic words. The list refreshes every minute from live RSS feeds."
        updatedAt={hl?.updatedAt || market.updatedAt}
        stream={stream}
        status={status}
      />

      <div className="mx-auto max-w-[1440px] space-y-4 px-4 pb-14 sm:px-6 lg:px-8">
        <div className="rise-in flex flex-wrap items-center gap-2.5">
          <LiveChip on={!!hl}>{hl ? `Live · ${hl.scanned} stories scanned` : 'Offline'}</LiveChip>
          {hl && (
            <>
              <span className="chip">Window · last {hl.windowDays} days</span>
              <span className="chip">{items.length} highlights</span>
            </>
          )}
          <span className="chip">
            <span className="text-glow">▲ {stats.sentiment.long} long</span>
            <span className="text-slate-600">·</span>
            <span className="text-rose">▼ {stats.sentiment.short} short</span>
            <span className="text-slate-600">·</span>
            <span className="text-slate-400">● {stats.sentiment.neutral} neutral</span>
          </span>
        </div>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
          <div className="space-y-3 lg:col-span-8">
            {items.length === 0 ? (
              <section className="panel p-6">
                <p className="text-sm text-slate-500">
                  Highlight ranking is not reachable right now. Headlines are still live on the News page.
                </p>
              </section>
            ) : (
              items.map((n, i) => {
                const cat = CATEGORY[n.category]
                return (
                  <article key={n.id} className="group panel p-5 transition hover:border-white/[0.14] sm:p-6">
                    <NewsThumb item={n} className="mb-4 h-44 w-full sm:h-52" />
                    <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
                      <span className="mono text-[13px] font-semibold text-slate-500">#{i + 1}</span>
                      {cat && (
                        <span className={`inline-flex rounded-md border px-1.5 py-0.5 text-[9.5px] font-semibold ${cat.cls}`}>{cat.label}</span>
                      )}
                      <span className={`inline-flex rounded-full border px-2 py-0.5 text-[10px] font-semibold ${
                        n.coverage >= 2 ? 'border-glow/25 bg-glow/10 text-glow' : 'border-white/10 bg-white/[0.04] text-slate-400'
                      }`}>
                        {n.coverage} {n.coverage === 1 ? 'outlet' : 'outlets'}
                      </span>
                      <span>{n.source}</span>
                      <span className="h-0.5 w-0.5 rounded-full bg-slate-700" />
                      <span>{ago(n.publishedAt)}</span>
                      <span className="ml-auto">
                        <SentimentBadge value={n.sentiment} />
                      </span>
                    </div>

                    <h2 className="mt-2.5 font-display text-[17px] font-semibold leading-snug tracking-tight text-white">
                      {n.link ? (
                        <a href={n.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-2 hover:text-glow">
                          <span>{n.title}</span>
                          <ExternalLink size={13} className="mt-1.5 shrink-0 text-slate-500" />
                        </a>
                      ) : (
                        n.title
                      )}
                    </h2>

                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      {(n.tags || []).map((t) => (
                        <span key={t} className="mono rounded-md border border-white/[0.07] bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-slate-400">
                          {t}
                        </span>
                      ))}
                      <span className="mono ml-auto text-[10.5px] text-slate-600">{fmtPhtDateTime(n.publishedAt)} PHT</span>
                    </div>

                    {n.related?.length > 0 && (
                      <div className="mt-4 rounded-2xl border border-white/[0.05] bg-white/[0.015] p-3.5">
                        <div className="label">Also covered by</div>
                        <ul className="mt-2 space-y-2">
                          {n.related.map((r) => (
                            <li key={r.link + r.publishedAt} className="flex items-start gap-2 text-[12px] leading-snug">
                              <span className="mono w-24 shrink-0 truncate text-[10.5px] text-slate-500">{r.source}</span>
                              <a href={r.link} target="_blank" rel="noopener noreferrer" className="min-w-0 text-slate-300 hover:text-glow">
                                {r.title}
                              </a>
                            </li>
                          ))}
                        </ul>
                      </div>
                    )}
                  </article>
                )
              })
            )}
          </div>

          <aside className="space-y-4 lg:sticky lg:top-40 lg:col-span-4">
            <section className="panel p-5">
              <div className="label">Most mentioned</div>
              <h3 className="mt-1.5 font-display text-base font-semibold tracking-tight text-white">Tags across live headlines</h3>
              <div className="mt-3 flex flex-wrap gap-1.5">
                {stats.tags.length === 0 && <span className="text-xs text-slate-500">No tags yet.</span>}
                {stats.tags.map(([tag, count]) => (
                  <span key={tag} className="mono inline-flex items-center gap-1.5 rounded-lg border border-white/[0.07] bg-white/[0.03] px-2 py-1 text-[11px] text-slate-300">
                    {tag} <span className="text-slate-500">{count}</span>
                  </span>
                ))}
              </div>
            </section>

            <section className="panel p-5">
              <div className="label">Outlets</div>
              <h3 className="mt-1.5 font-display text-base font-semibold tracking-tight text-white">Headlines per source</h3>
              <ul className="mt-3 space-y-2">
                {stats.outlets.map(([name, count]) => (
                  <li key={name} className="flex items-center justify-between gap-3 text-[12.5px]">
                    <span className="text-slate-300">{name}</span>
                    <span className="mono text-slate-500">{count}</span>
                  </li>
                ))}
              </ul>
            </section>
          </aside>
        </div>
      </div>
    </>
  )
}
