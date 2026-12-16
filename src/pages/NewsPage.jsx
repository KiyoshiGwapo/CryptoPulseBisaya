import { useMemo, useState } from 'react'
import { Search } from 'lucide-react'
import { PageHead, LiveChip } from '../components/PageHead'
import { NewsWire } from '../components/NewsWire'

const CATS = [
  { id: 'all', label: 'All' },
  { id: 'crypto', label: 'Crypto' },
  { id: 'ai', label: 'AI & Tech' },
  { id: 'security', label: 'Security' },
]
const SENT = [
  { id: 'all', label: 'All' },
  { id: 'long', label: 'Long' },
  { id: 'short', label: 'Short' },
  { id: 'neutral', label: 'Neutral' },
]

function normCat(n) {
  return n.category || 'crypto'
}

export function NewsPage({ market, status, stream }) {
  const [cat, setCat] = useState('all')
  const [sent, setSent] = useState('all')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(30)

  const counts = useMemo(() => {
    const c = { all: market.news.length, crypto: 0, ai: 0, security: 0 }
    for (const n of market.news) c[normCat(n)] = (c[normCat(n)] || 0) + 1
    return c
  }, [market.news])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return market.news.filter((n) => {
      if (cat !== 'all' && normCat(n) !== cat) return false
      if (sent !== 'all' && n.sentiment !== sent) return false
      if (q) {
        const hay = `${n.title} ${n.source} ${(n.tags || []).join(' ')}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [market.news, cat, sent, query])

  const shown = filtered.slice(0, limit)

  return (
    <>
      <PageHead
        badge="NEWS"
        title="Every headline,"
        highlight="one live wire."
        sub="Crypto, AI & Tech and Security headlines from public RSS feeds. New items arrive as the feeds publish. Sentiment and tags come from a simple keyword model, not advice."
        updatedAt={market.newsUpdatedAt || market.updatedAt}
        stream={stream}
        status={status}
      />

      <div className="mx-auto max-w-[1440px] space-y-4 px-4 pb-14 sm:px-6 lg:px-8">
        <section className="panel p-5 sm:p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="no-scrollbar flex max-w-full items-center gap-1 overflow-x-auto rounded-full border border-white/[0.07] bg-white/[0.025] p-1">
              {CATS.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onClick={() => {
                    setCat(c.id)
                    setLimit(30)
                  }}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition ${
                    cat === c.id ? 'bg-glow font-semibold text-void' : 'text-slate-400 hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  {c.label} <span className={`mono ml-1 text-[10.5px] ${cat === c.id ? 'text-void/70' : 'text-slate-600'}`}>{counts[c.id] ?? 0}</span>
                </button>
              ))}
            </div>
            <LiveChip on={market.newsSource === 'live'}>
              {market.newsSource === 'live' ? 'Live RSS · refreshes every minute' : 'Demo feed'}
            </LiveChip>
          </div>

          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {SENT.map((o) => (
                <button
                  key={o.id}
                  type="button"
                  onClick={() => {
                    setSent(o.id)
                    setLimit(30)
                  }}
                  className={`rounded-full border px-3 py-1 text-[11.5px] font-medium transition ${
                    sent === o.id
                      ? 'border-glow/40 bg-glow/15 text-glow'
                      : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-white'
                  }`}
                >
                  {o.label}
                </button>
              ))}
            </div>
            <label className="relative w-full sm:w-64">
              <Search size={14} className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 text-slate-500" />
              <input
                type="search"
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value)
                  setLimit(30)
                }}
                placeholder="Search headlines, tags, sources"
                aria-label="Search headlines"
                className="w-full rounded-full border border-white/[0.08] bg-white/[0.02] py-2 pl-9 pr-3 text-[12.5px] text-slate-200 placeholder:text-slate-600 focus:border-glow/40 focus:outline-none"
              />
            </label>
          </div>

          <div className="mt-4">
            <NewsWire items={shown} empty="No headlines match these filters right now." />
          </div>

          {filtered.length > shown.length && (
            <div className="mt-5 flex justify-center">
              <button
                type="button"
                onClick={() => setLimit((l) => l + 30)}
                className="rounded-xl border border-white/10 bg-white/[0.04] px-5 py-2.5 text-[12.5px] font-semibold text-white transition hover:border-glow/40 hover:bg-glow/10 hover:text-glow"
              >
                Show more · {filtered.length - shown.length} left
              </button>
            </div>
          )}

          {market.newsSource === 'live' && market.newsProvider && (
            <p className="mt-4 text-[10.5px] leading-relaxed text-slate-600">Sources: {market.newsProvider}.</p>
          )}
        </section>
      </div>
    </>
  )
}
