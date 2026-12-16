import { useMemo, useState } from 'react'
import { ExternalLink } from 'lucide-react'
import { PageHead, LiveChip, useNow } from '../components/PageHead'
import { StatTile } from '../components/Tile'
import { NewsWire, SentimentBadge, ago } from '../components/NewsWire'

const AI_RE = /\b(ai|artificial intelligence|openai|anthropic|claude|chatgpt|gpt|llm|gemini|copilot|agentic|agents?|neural|machine learning|model)\b/i
const LAUNCH_RE = /\b(launch\w*|unveil\w*|release\w*|introduc\w*|debut\w*|announc\w*|ships?|rolls out)\b/i

const TABS = [
  { id: 'all', label: 'All' },
  { id: 'ai', label: 'AI only' },
  { id: 'tech', label: 'Tech only' },
  { id: 'launch', label: 'Launches' },
]
const SENT = [
  { id: 'all', label: 'All' },
  { id: 'long', label: 'Long' },
  { id: 'short', label: 'Short' },
  { id: 'neutral', label: 'Neutral' },
]

function FilterPills({ options, value, onChange }) {
  return (
    <div className="flex flex-wrap items-center gap-1.5">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          onClick={() => onChange(o.id)}
          className={`rounded-full border px-3 py-1 text-[11.5px] font-medium transition ${
            value === o.id
              ? 'border-glow/40 bg-glow/15 text-glow'
              : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-white'
          }`}
        >
          {o.label}
        </button>
      ))}
    </div>
  )
}

export function AiTechPage({ market, status, stream }) {
  const now = useNow(30000)
  const [tab, setTab] = useState('all')
  const [sent, setSent] = useState('all')

  const aiNews = useMemo(() => market.news.filter((n) => n.category === 'ai'), [market.news])
  const hn = market.hn || []
  const highlights = (market.highlights?.items || []).filter((n) => n.category === 'ai').slice(0, 4)

  const stats = useMemo(() => {
    const cutoff = now - 24 * 3600000
    const last24 = aiNews.filter((n) => n.publishedAt >= cutoff)
    const up = last24.filter((n) => n.sentiment === 'long').length
    const down = last24.filter((n) => n.sentiment === 'short').length
    const neutral = last24.length - up - down
    const launches = aiNews.filter((n) => n.publishedAt >= now - 72 * 3600000 && LAUNCH_RE.test(n.title)).length
    return { last24: last24.length, up, down, neutral, launches }
  }, [aiNews, now])

  const filtered = useMemo(() => {
    return aiNews.filter((n) => {
      if (tab === 'ai' && !AI_RE.test(n.title)) return false
      if (tab === 'tech' && AI_RE.test(n.title)) return false
      if (tab === 'launch' && !LAUNCH_RE.test(n.title)) return false
      if (sent !== 'all' && n.sentiment !== sent) return false
      return true
    })
  }, [aiNews, tab, sent])

  return (
    <>
      <PageHead
        badge="AI & TECH"
        title="AI & Tech."
        highlight="What labs ship next."
        sub="Model launches, lab announcements, big-tech news and what is viral on Hacker News. Headlines come from TechCrunch, The Verge and Hacker News live RSS and APIs, and refresh every minute."
        updatedAt={market.updatedAt}
        stream={stream}
        status={status}
      />

      <div className="mx-auto max-w-[1440px] space-y-4 px-4 pb-14 sm:px-6 lg:px-8">
        <div className="rise-in grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile label="AI & Tech headlines · 24h" value={stats.last24} sub={`${aiNews.length} in the current live feed`} />
          <StatTile
            label="Sentiment · 24h"
            value={
              <span className="flex flex-wrap items-baseline gap-2 text-[18px]">
                <span className="text-glow">▲ {stats.up}</span>
                <span className="text-rose">▼ {stats.down}</span>
                <span className="text-slate-400">● {stats.neutral}</span>
              </span>
            }
            sub="Keyword read of each headline"
          />
          <StatTile label="Launches · 72h" value={stats.launches} sub="Models, chips and products (keyword match)" />
          <StatTile
            label="Top on Hacker News"
            value={hn[0] ? hn[0].points.toLocaleString('en-US') : '—'}
            sub={hn[0] ? hn[0].title : 'Hacker News feed is offline'}
          />
        </div>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
          <section className="panel p-5 sm:p-6 lg:col-span-7">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="label">Trending now</div>
                <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">AI & Tech stories with the widest coverage</h2>
                <p className="mt-1 text-xs leading-relaxed text-slate-500">Grouped from the last 7 days of live RSS feeds.</p>
              </div>
              <LiveChip on={!!market.highlights}>{market.highlights ? 'Live' : 'Offline'}</LiveChip>
            </div>
            {highlights.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">No grouped AI & Tech stories yet. The wire below still has the latest items.</p>
            ) : (
              <ol className="mt-3 divide-y divide-white/[0.05]">
                {highlights.map((n, i) => (
                  <li key={n.id} className="flex items-start gap-3 py-3">
                    <span className="mono w-6 shrink-0 text-[12px] font-semibold text-slate-600">#{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <a href={n.link} target="_blank" rel="noopener noreferrer" className="inline-flex items-start gap-1.5 font-display text-[13.5px] font-medium leading-snug text-slate-100 hover:text-glow">
                        <span>{n.title}</span>
                        <ExternalLink size={12} className="mt-1 shrink-0 text-slate-500" />
                      </a>
                      <div className="mt-1.5 flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
                        <span className="text-glow">{n.coverage} {n.coverage === 1 ? 'outlet' : 'outlets'}</span>
                        <span className="h-0.5 w-0.5 rounded-full bg-slate-700" />
                        <span>{n.source}</span>
                        <span className="h-0.5 w-0.5 rounded-full bg-slate-700" />
                        <span>{ago(n.publishedAt)}</span>
                        <SentimentBadge value={n.sentiment} />
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>

          <section className="panel p-5 sm:p-6 lg:col-span-5">
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div>
                <div className="label">Viral on Hacker News</div>
                <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">Front page right now</h2>
              </div>
              <LiveChip on={hn.length > 0}>{hn.length > 0 ? 'Live' : 'Offline'}</LiveChip>
            </div>
            {hn.length === 0 ? (
              <p className="mt-4 text-sm text-slate-500">Hacker News feed is not reachable right now.</p>
            ) : (
              <ol className="mt-3 divide-y divide-white/[0.05]">
                {hn.slice(0, 8).map((h, i) => (
                  <li key={h.id} className="flex items-start gap-3 py-2.5">
                    <span className="mono w-5 shrink-0 text-[11px] text-slate-600">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <a href={h.url} target="_blank" rel="noopener noreferrer" className="font-display text-[12.5px] font-medium leading-snug text-slate-100 hover:text-glow">
                        {h.title}
                      </a>
                      <div className="mono mt-1 flex items-center gap-2 text-[10.5px] text-slate-500">
                        <span className="text-glow">▲ {h.points}</span>
                        <span>💬 {h.comments}</span>
                        <span>{ago(h.publishedAt)}</span>
                      </div>
                    </div>
                  </li>
                ))}
              </ol>
            )}
          </section>
        </div>

        <section className="panel p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="label">AI & Tech wire · {aiNews.length}</div>
              <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">All AI & Tech headlines</h2>
            </div>
            <LiveChip on={market.newsSource === 'live'}>{market.newsSource === 'live' ? 'Live RSS' : 'Demo feed'}</LiveChip>
          </div>
          <div className="mt-4 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
            <FilterPills options={TABS} value={tab} onChange={setTab} />
            <FilterPills options={SENT} value={sent} onChange={setSent} />
          </div>
          <div className="mt-2">
            <NewsWire items={filtered.slice(0, 40)} empty="No headlines match these filters right now." />
          </div>
        </section>
      </div>
    </>
  )
}
