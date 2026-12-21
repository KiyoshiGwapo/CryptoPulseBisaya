import { useMemo, useState } from 'react'
import { RefreshCw, Search } from 'lucide-react'
import { PageHead, LiveChip } from '../components/PageHead'
import { NewsWire, NewsThumb, SentimentBadge, ago } from '../components/NewsWire'

const CATS = [
  { id: 'all', label: 'All' },
  { id: 'crypto', label: 'Crypto' },
  { id: 'markets', label: 'Markets' },
  { id: 'macro', label: 'Macro' },
  { id: 'banking', label: 'Banking' },
  { id: 'ai', label: 'AI & Tech' },
  { id: 'security', label: 'Security' },
  { id: 'world', label: 'World' },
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

const HIGH_IMPACT =
  /\b(sec|etf|fed|fomc|cpi|rate|tariff|ban|banned|hack|hacked|exploit|stolen|lawsuit|sues|approval|approves|record|crash|plunge|surge|soar|liquidat\w*|bankrupt\w*|breach|zero-day|ransomware)\b/i

export function NewsPage({ market, status, stream, refresh, refreshing, watchlist = [] }) {
  const [asset, setAsset] = useState(() => new URLSearchParams(window.location.search).get('asset') || 'all')
  const [source, setSource] = useState('all')
  const [high, setHigh] = useState(false)
  const [mine, setMine] = useState(false)
  const [cat, setCat] = useState('all')
  const [sent, setSent] = useState('all')
  const [query, setQuery] = useState('')
  const [limit, setLimit] = useState(30)

  const counts = useMemo(() => {
    const c = { all: market.news.length }
    for (const n of market.news) c[normCat(n)] = (c[normCat(n)] || 0) + 1
    return c
  }, [market.news])

  const assets = useMemo(() => {
    const m = new Map()
    for (const n of market.news) for (const a of n.assets || []) m.set(a, (m.get(a) || 0) + 1)
    return [...m.entries()].sort((a, b) => b[1] - a[1]).map(([a]) => a)
  }, [market.news])

  const mood = useMemo(() => {
    const L = market.news.filter((n) => n.sentiment === 'long').length
    const S = market.news.filter((n) => n.sentiment === 'short').length
    const N = market.news.length || 1
    return { L, S, neutral: N - L - S, N, net: Math.round(((L - S) / N) * 100) }
  }, [market.news])

  const sources = useMemo(() => [...new Set(market.news.map((n) => n.source))].sort(), [market.news])

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase()
    return market.news.filter((n) => {
      if (source !== 'all' && n.source !== source) return false
      if (asset !== 'all' && !(n.assets || n.tags || []).includes(asset)) return false
      if (high && !(n.impact ?? HIGH_IMPACT.test(n.title))) return false
      if (mine && ![...(n.assets || []), ...(n.tags || [])].some((t) => watchlist.includes(t))) return false
      if (cat !== 'all' && normCat(n) !== cat) return false
      if (sent !== 'all' && n.sentiment !== sent) return false
      if (q) {
        const hay = `${n.title} ${n.source} ${(n.tags || []).join(' ')}`.toLowerCase()
        if (!hay.includes(q)) return false
      }
      return true
    })
  }, [market.news, cat, sent, query, source, asset, high, mine, watchlist])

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
            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                onClick={() => setHigh((v) => !v)}
                className={`rounded-full border px-3 py-1 text-[11.5px] font-medium transition ${high ? 'border-rose/40 bg-rose/15 text-rose' : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white'}`}
              >
                High impact
              </button>
              <button
                type="button"
                onClick={() => setMine((v) => !v)}
                className={`rounded-full border px-3 py-1 text-[11.5px] font-medium transition ${mine ? 'border-glow/40 bg-glow/15 text-glow' : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:text-white'}`}
              >
                {mine ? '★ My watchlist' : 'All assets'}
              </button>
              <select
                value={asset}
                onChange={(e) => setAsset(e.target.value)}
                aria-label="Filter by asset"
                className="rounded-full border border-white/[0.08] bg-void px-3 py-1 text-[11.5px] text-slate-300 focus:outline-none"
              >
                <option value="all">Any asset</option>
                {assets.map((a) => (
                  <option key={a} value={a}>{a}</option>
                ))}
              </select>
              <select
                value={source}
                onChange={(e) => setSource(e.target.value)}
                aria-label="Filter by source"
                className="rounded-full border border-white/[0.08] bg-void px-3 py-1 text-[11.5px] text-slate-300 focus:outline-none"
              >
                <option value="all">All sources</option>
                {sources.map((s) => (
                  <option key={s} value={s}>{s}</option>
                ))}
              </select>
              {refresh && (
                <button
                  type="button"
                  onClick={refresh}
                  className="inline-flex items-center gap-1.5 rounded-full border border-white/[0.08] bg-white/[0.02] px-3 py-1 text-[11.5px] font-medium text-slate-300 hover:text-white"
                >
                  <RefreshCw size={12} className={refreshing ? 'animate-spin' : ''} /> Refresh
                </button>
              )}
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

          <div className="mt-4 flex items-center gap-3 text-[11.5px] text-slate-500">
            <span className="label">News mood</span>
            <div className="flex h-1.5 w-40 overflow-hidden rounded-full bg-white/[0.06]">
              <i className="bg-glow" style={{ width: `${(mood.L / mood.N) * 100}%` }} />
              <i className="bg-slate-600/60" style={{ width: `${(mood.neutral / mood.N) * 100}%` }} />
              <i className="bg-rose" style={{ width: `${(mood.S / mood.N) * 100}%` }} />
            </div>
            <span className={`mono font-semibold ${mood.net > 5 ? 'text-glow' : mood.net < -5 ? 'text-rose' : 'text-slate-400'}`}>
              {mood.net > 0 ? '+' : ''}{mood.net}
            </span>
            <span>{filtered.length} shown{asset !== 'all' ? ` · ${asset}` : ''}</span>
          </div>

          {shown[0] && (
            <a href={shown[0].link} target="_blank" rel="noopener noreferrer" className="group mt-4 grid gap-4 rounded-2xl border border-white/[0.06] bg-white/[0.02] p-3 sm:grid-cols-[320px_1fr]">
              <NewsThumb item={shown[0]} className="h-44 w-full" />
              <div className="flex flex-col justify-center">
                <div className="flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
                  <span className="label">Featured</span>
                  <span className="font-semibold uppercase tracking-[0.14em] text-slate-400">{shown[0].source}</span>
                  <span>{ago(shown[0].publishedAt)}</span>
                  <SentimentBadge value={shown[0].sentiment} />
                </div>
                <h2 className="mt-2 font-display text-[19px] font-semibold leading-snug text-white transition group-hover:text-glow">{shown[0].title}</h2>
              </div>
            </a>
          )}

          <div className="mt-2">
            <NewsWire items={shown.slice(1)} empty="No headlines match these filters right now." />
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
