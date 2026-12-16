import { PageHead, LiveChip } from '../components/PageHead'
import { StatTile } from '../components/Tile'
import { Movers } from '../components/Movers'
import { Watchlist } from '../components/Watchlist'
import { NewsWire } from '../components/NewsWire'
import { HacksTable, fmtHackAmount } from '../components/HacksTable'
import { Link } from '../components/Link'
import { Pct } from '../components/ui'
import { fmtUsdCompact } from '../lib/format'

export function CryptoPage({ market, status, stream, refreshing, refresh, watchlist, onToggle, onSelect }) {
  const g = market.global
  const btc = market.coins.find((c) => c.symbol === 'BTC')
  const eth = market.coins.find((c) => c.symbol === 'ETH')
  const ethBtc = btc && eth && btc.price ? eth.price / btc.price : null
  const ethBtc7d =
    btc && eth ? ((1 + (eth.change7d || 0) / 100) / (1 + (btc.change7d || 0) / 100) - 1) * 100 : null
  const cryptoNews = market.news.filter((n) => !n.category || n.category === 'crypto')
  const hacks = market.hacks

  return (
    <>
      <PageHead
        badge="CRYPTO"
        title="Crypto only."
        highlight="What needs attention now."
        sub="Market mood, crowding, liquidity and the stories behind the coins. Prices tick every second over a live stream. Macro, news, hacks and headlines refresh every minute."
        updatedAt={market.updatedAt}
        stream={stream}
        status={status}
      />

      <div className="mx-auto max-w-[1440px] space-y-4 px-4 pb-14 sm:px-6 lg:px-8">
        <div className="rise-in grid gap-3 sm:grid-cols-2 lg:grid-cols-3">
          <StatTile
            label="Total market cap"
            value={fmtUsdCompact(g.totalMcap)}
            sub={
              <>
                <Pct value={g.cap24} className="text-[11.5px]" /> 24h · cap-weighted on {market.coins.length} coins
              </>
            }
          />
          <StatTile
            label="24h volume"
            value={fmtUsdCompact(g.totalVolume)}
            sub={`${g.volumeToMcap.toFixed(1)}% of market cap traded today`}
          />
          <StatTile
            label="BTC dominance"
            value={`${g.btcDominance.toFixed(1)}%`}
            sub={`ETH dominance ${g.ethDominance.toFixed(1)}%`}
          />
          <StatTile
            label="Fear & Greed"
            value={Math.round(market.fngNow)}
            tone={market.fngNow >= 55 ? 'up' : market.fngNow < 45 ? 'down' : 'amber'}
            sub={market.mood.sentiment.label || 'Neutral'}
          />
          <StatTile
            label="ETH / BTC"
            value={ethBtc != null ? ethBtc.toFixed(5) : '—'}
            sub={
              ethBtc7d != null ? (
                <>
                  <Pct value={ethBtc7d} className="text-[11.5px]" /> 7d
                </>
              ) : (
                'Waiting for coin prices'
              )
            }
          />
          <StatTile
            label="Breadth 24h"
            value={`${market.breadth.pct}%`}
            tone={market.breadth.pct >= 55 ? 'up' : market.breadth.pct < 45 ? 'down' : 'amber'}
            sub={`${market.breadth.advancing} up · ${market.breadth.declining} down today`}
          />
        </div>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
          <Movers market={market} onSelect={onSelect} className="lg:col-span-7" />
          <div className="lg:col-span-5">
            <Watchlist market={market} watchlist={watchlist} onToggle={onToggle} onSelect={onSelect} />
          </div>
        </div>

        <section className="panel p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="label">Crypto news</div>
              <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">Stories that touch your watchlist</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Crypto headlines from Cointelegraph and Decrypt. Sentiment tags are a simple keyword read, not advice.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <LiveChip on={market.newsSource === 'live'}>{market.newsSource === 'live' ? 'Live RSS' : 'Demo feed'}</LiveChip>
              <Link to="/news" className="text-[12px] font-semibold text-glow hover:underline">
                All news →
              </Link>
            </div>
          </div>
          <NewsWire items={cryptoNews.slice(0, 12)} />
        </section>

        <section className="panel p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="label">Hacks & exploits · 30 days</div>
              <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">
                {hacks ? (
                  <>
                    {fmtHackAmount(hacks.total30d)} stolen across {hacks.count30d} exploits
                  </>
                ) : (
                  'Crypto exploits tracker'
                )}
              </h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Recent incidents from DeFiLlama. Amounts are the reported loss at the time of the incident.
              </p>
            </div>
            <div className="flex items-center gap-3">
              <LiveChip on={!!hacks}>{hacks ? 'Live · DeFiLlama' : 'Offline'}</LiveChip>
              <Link to="/security" className="text-[12px] font-semibold text-glow hover:underline">
                Security desk →
              </Link>
            </div>
          </div>
          <HacksTable hacks={hacks} limit={10} />
        </section>
      </div>
    </>
  )
}
