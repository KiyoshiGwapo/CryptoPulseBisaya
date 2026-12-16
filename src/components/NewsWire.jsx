import { useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { useNow } from './PageHead'

export const SENTIMENT = {
  long: { label: 'LONG', cls: 'border-glow/25 bg-glow/10 text-glow' },
  short: { label: 'SHORT', cls: 'border-rose/25 bg-rose/10 text-rose' },
  neutral: { label: 'NEUTRAL', cls: 'border-white/10 bg-white/[0.04] text-slate-400' },
}

export const CATEGORY = {
  crypto: { label: 'Crypto', cls: 'border-indigo-400/25 bg-indigo-400/10 text-indigo-300' },
  ai: { label: 'AI & Tech', cls: 'border-glow-2/25 bg-glow-2/10 text-glow-2' },
  security: { label: 'Security', cls: 'border-rose/25 bg-rose/10 text-rose' },
  markets: { label: 'Markets', cls: 'border-amber-300/25 bg-amber-300/10 text-amber-200' },
  macro: { label: 'Macro', cls: 'border-sky-400/25 bg-sky-400/10 text-sky-300' },
  banking: { label: 'Banking', cls: 'border-violet-400/25 bg-violet-400/10 text-violet-300' },
  world: { label: 'World', cls: 'border-slate-400/25 bg-slate-400/10 text-slate-300' },
}

/** Story picture with a graceful fallback tile when the image is missing or blocked. */
export function NewsThumb({ item, className = 'h-[88px] w-[132px]' }) {
  const [failed, setFailed] = useState(false)
  const box = `relative shrink-0 overflow-hidden rounded-lg border border-white/[0.07] bg-white/[0.03] ${className}`
  if (!item.image || failed) {
    return (
      <div className={`${box} flex items-center justify-center bg-gradient-to-br from-glow/10 to-indigo-400/10`} aria-hidden="true">
        <span className="font-display text-xl font-semibold text-slate-500">{(item.source || '?').slice(0, 1)}</span>
      </div>
    )
  }
  return (
    <div className={box}>
      <img
        src={item.image}
        alt=""
        loading="lazy"
        decoding="async"
        referrerPolicy="no-referrer"
        onError={() => setFailed(true)}
        className="h-full w-full object-cover transition duration-300 group-hover:scale-105"
      />
    </div>
  )
}

export function ago(ms) {
  if (!ms) return '—'
  const mins = Math.max(1, Math.round((Date.now() - ms) / 60000))
  if (mins < 60) return `${mins}m ago`
  const h = Math.floor(mins / 60)
  if (h < 48) return `${h}h ago`
  return `${Math.floor(h / 24)}d ago`
}

export function SentimentBadge({ value }) {
  const tag = SENTIMENT[value] || SENTIMENT.neutral
  return (
    <span className={`inline-flex rounded-full border px-2 py-0.5 text-[9.5px] font-bold tracking-[0.12em] ${tag.cls}`}>
      {tag.label}
    </span>
  )
}

/**
 * Live headline list. Used by News, Crypto, AI & Tech and Security pages.
 * Re-renders every 30s so "x min ago" labels stay current.
 */
export function NewsWire({ items, columns = 2, showCategory = false, empty = 'No headlines to show right now.' }) {
  useNow(30000)

  if (!items?.length) {
    return <p className="py-6 text-sm text-slate-500">{empty}</p>
  }

  return (
    <div className={`grid gap-x-8 ${columns === 2 ? 'sm:grid-cols-2' : ''}`}>
      {items.map((n, i) => {
        const cat = CATEGORY[n.category]
        return (
          <article
            key={n.id}
            className={`group border-b border-white/[0.055] py-4 ${columns === 2 ? 'sm:[&:nth-child(2)]:border-t sm:[&:nth-child(2)]:border-white/[0.055]' : ''} ${i === 0 ? 'border-t border-white/[0.055]' : ''} ${columns === 2 && i === 1 ? 'sm:border-t sm:border-white/[0.055]' : ''}`}
          >
            <div className="flex gap-3.5">
            <NewsThumb item={n} />
            <div className="min-w-0 flex-1">
            <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
              <span className="font-semibold uppercase tracking-[0.14em] text-slate-400">{n.source}</span>
              <span className="h-0.5 w-0.5 rounded-full bg-slate-700" />
              <span>{ago(n.publishedAt)}</span>
              {showCategory && cat && (
                <span className={`inline-flex rounded-md border px-1.5 py-0.5 text-[9.5px] font-semibold ${cat.cls}`}>{cat.label}</span>
              )}
              <span className="ml-auto">
                <SentimentBadge value={n.sentiment} />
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
            {n.tags?.length > 0 && (
              <div className="mt-2.5 flex flex-wrap items-center gap-1.5">
                {n.tags.map((t) => (
                  <span key={t} className="mono rounded-md border border-white/[0.07] bg-white/[0.03] px-1.5 py-0.5 text-[10px] text-slate-400">
                    {t}
                  </span>
                ))}
              </div>
            )}
            </div>
            </div>
          </article>
        )
      })}
    </div>
  )
}
