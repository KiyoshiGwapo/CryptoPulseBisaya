import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMarketData } from './hooks/useMarketData'
import { Header } from './components/Header'
import { Hero } from './components/Hero'
import { MoodPanel } from './components/MoodPanel'
import { StatTiles } from './components/StatTiles'
import { Watchlist } from './components/Watchlist'
import { Sentiment } from './components/Sentiment'
import { Heatmap } from './components/Heatmap'
import { MarketTable } from './components/MarketTable'
import { Movers } from './components/Movers'
import { CrowdPanel } from './components/CrowdPanel'
import { MacroPanel } from './components/MacroPanel'
import { NewsPanel } from './components/NewsPanel'
import { CoinDrawer } from './components/CoinDrawer'
import { Footer } from './components/Footer'

const STORAGE_KEY = 'cpb:watchlist:v1'
const DEFAULT_WATCHLIST = ['BTC', 'ETH', 'SOL', 'ZEC', 'ADA', 'NEAR', 'SUI', 'ARB']

function readWatchlist() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.every((s) => typeof s === 'string')) return parsed
    }
  } catch {
    /* storage can be blocked; fall back to defaults */
  }
  return DEFAULT_WATCHLIST
}

export default function App() {
  const { market, status, stream, refreshing, refresh } = useMarketData()
  const [watchlist, setWatchlist] = useState(readWatchlist)
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(watchlist))
    } catch {
      /* ignore quota / privacy-mode errors */
    }
  }, [watchlist])

  const toggleWatch = useCallback((symbol) => {
    setWatchlist((prev) => (prev.includes(symbol) ? prev.filter((s) => s !== symbol) : [...prev, symbol]))
  }, [])

  const openCoin = useCallback((symbol) => setSelected(symbol), [])
  const closeCoin = useCallback(() => setSelected(null), [])

  const selectedCoin = useMemo(
    () => (selected ? market.coins.find((c) => c.symbol === selected) || null : null),
    [selected, market.coins],
  )

  const drawerCoin = selectedCoin ? { ...selectedCoin, source: market.source } : null

  return (
    <div className="relative min-h-screen">
      <Header
        market={market}
        status={status}
        refreshing={refreshing}
        refresh={refresh}
        onSelectCoin={openCoin}
      />

      <main>
        <Hero market={market} status={status} stream={stream} refreshing={refreshing} refresh={refresh} />

        <div className="mx-auto max-w-[1440px] space-y-4 px-4 pb-14 sm:px-6 lg:px-8">
          {/* Row A — mood gauge + headline stats */}
          <div className="rise-in grid grid-cols-1 gap-4 lg:grid-cols-12">
            <MoodPanel market={market} />
            <StatTiles market={market} />
          </div>

          {/* Row B — watchlist + crowd sentiment */}
          <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
            <Watchlist market={market} watchlist={watchlist} onToggle={toggleWatch} onSelect={openCoin} />
            <Sentiment market={market} />
          </div>

          {/* Row C — heatmap */}
          <Heatmap market={market} onSelect={openCoin} />

          {/* Row D — market table */}
          <MarketTable market={market} watchlist={watchlist} onToggle={toggleWatch} onSelect={openCoin} />

          {/* Row E — movers + positioning */}
          <div id="movers" className="grid scroll-mt-28 grid-cols-1 items-start gap-4 lg:grid-cols-12">
            <Movers market={market} onSelect={openCoin} className="lg:col-span-7" />
            <CrowdPanel market={market} className="lg:col-span-5" />
          </div>

          {/* Row F — macro + news */}
          <MacroPanel market={market} />
          <NewsPanel market={market} />
        </div>
      </main>

      <Footer market={market} />

      {drawerCoin && (
        <CoinDrawer
          coin={drawerCoin}
          starred={watchlist.includes(drawerCoin.symbol)}
          onToggle={toggleWatch}
          onClose={closeCoin}
        />
      )}
    </div>
  )
}
