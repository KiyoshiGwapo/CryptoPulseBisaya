import { useMemo, useState } from 'react'
import { PageHead, LiveChip, useNow } from '../components/PageHead'
import { StatTile } from '../components/Tile'
import { NewsWire, ago } from '../components/NewsWire'
import { HacksTable, fmtHackAmount } from '../components/HacksTable'

const SENT = [
  { id: 'all', label: 'All' },
  { id: 'long', label: 'Long' },
  { id: 'short', label: 'Short' },
  { id: 'neutral', label: 'Neutral' },
]

export function SecurityPage({ market, status, stream }) {
  const now = useNow(30000)
  const [sent, setSent] = useState('all')

  const securityNews = useMemo(() => market.news.filter((n) => n.category === 'security'), [market.news])
  const hacks = market.hacks

  const stats = useMemo(() => {
    const cutoff = now - 24 * 3600000
    const last24 = securityNews.filter((n) => n.publishedAt >= cutoff)
    const short = last24.filter((n) => n.sentiment === 'short').length
    return {
      last24: last24.length,
      shortPct: last24.length ? Math.round((short / last24.length) * 100) : 0,
    }
  }, [securityNews, now])

  const filtered = useMemo(
    () => securityNews.filter((n) => sent === 'all' || n.sentiment === sent),
    [securityNews, sent],
  )

  const latest = hacks?.items?.[0]

  return (
    <>
      <PageHead
        badge="HACKS & SECURITY"
        title="Hacks & Security."
        highlight="Know the threats first."
        sub="Crypto exploits from DeFiLlama and security headlines from The Hacker News, BleepingComputer and SecurityWeek. The list refreshes every minute. Sentiment is a keyword read of each headline."
        updatedAt={market.updatedAt}
        stream={stream}
        status={status}
      />

      <div className="mx-auto max-w-[1440px] space-y-4 px-4 pb-14 sm:px-6 lg:px-8">
        <div className="rise-in grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
          <StatTile
            label="Crypto stolen · 30d"
            value={hacks ? fmtHackAmount(hacks.total30d) : '—'}
            tone="down"
            sub={hacks ? `across ${hacks.count30d} exploits (DeFiLlama)` : 'Exploit feed is offline right now'}
          />
          <StatTile
            label="Crypto exploits · 30d"
            value={hacks ? hacks.count30d : '—'}
            sub={latest ? `Latest: ${latest.name} · ${ago(latest.date)}` : 'No recent incidents in the feed'}
          />
          <StatTile
            label="Security headlines · 24h"
            value={stats.last24}
            sub={`${securityNews.length} in the current live feed`}
          />
          <StatTile
            label="Read as short"
            value={`${stats.shortPct}%`}
            tone={stats.shortPct >= 60 ? 'down' : 'default'}
            sub="Share of 24h security headlines with bearish words"
          />
        </div>

        <section className="panel p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="label">Hacks & exploits · last 45 days</div>
              <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">Who got hit, how, and for how much</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Reported incidents from the DeFiLlama hacks database. Amounts are in USD at the time of the incident.
              </p>
            </div>
            <LiveChip on={!!hacks}>{hacks ? 'Live · DeFiLlama' : 'Offline'}</LiveChip>
          </div>
          <HacksTable hacks={hacks} limit={24} />
        </section>

        <section className="panel p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="label">Security wire · {securityNews.length}</div>
              <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">Security headlines right now</h2>
            </div>
            <LiveChip on={market.newsSource === 'live'}>{market.newsSource === 'live' ? 'Live RSS' : 'Demo feed'}</LiveChip>
          </div>
          <div className="mt-4 flex flex-wrap items-center gap-1.5">
            {SENT.map((o) => (
              <button
                key={o.id}
                type="button"
                onClick={() => setSent(o.id)}
                className={`rounded-full border px-3 py-1 text-[11.5px] font-medium transition ${
                  sent === o.id
                    ? 'border-rose/40 bg-rose/15 text-rose'
                    : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-white'
                }`}
              >
                {o.label}
              </button>
            ))}
          </div>
          <div className="mt-2">
            <NewsWire items={filtered.slice(0, 36)} empty="No security headlines match this filter right now." />
          </div>
        </section>
      </div>
    </>
  )
}
