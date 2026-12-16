import { Hero } from '../components/Hero'
import { MoodPanel } from '../components/MoodPanel'
import { StatTiles } from '../components/StatTiles'
import { Watchlist } from '../components/Watchlist'
import { Sentiment } from '../components/Sentiment'
import { Heatmap } from '../components/Heatmap'
import { MarketTable } from '../components/MarketTable'
import { Movers } from '../components/Movers'
import { CrowdPanel } from '../components/CrowdPanel'
import { MacroPanel } from '../components/MacroPanel'
import { WatchlistNews } from '../components/WatchlistNews'

export function MarketsPage({ market, status, stream, refreshing, refresh, watchlist, onToggle, onSelect }) {
  return (
    <>
      <Hero market={market} status={status} stream={stream} refreshing={refreshing} refresh={refresh} />

      <div className="mx-auto max-w-[1440px] space-y-4 px-4 pb-14 sm:px-6 lg:px-8">
        {/* Row A — mood gauge + headline stats */}
        <div className="rise-in grid grid-cols-1 gap-4 lg:grid-cols-12">
          <MoodPanel market={market} />
          <StatTiles market={market} />
        </div>

        {/* Row B — watchlist + crowd sentiment */}
        <div className="grid grid-cols-1 gap-4 lg:grid-cols-12">
          <Watchlist market={market} watchlist={watchlist} onToggle={onToggle} onSelect={onSelect} />
          <Sentiment market={market} />
        </div>

        {/* Row C — heatmap */}
        <Heatmap market={market} onSelect={onSelect} />

        {/* Row D — market table */}
        <MarketTable market={market} watchlist={watchlist} onToggle={onToggle} onSelect={onSelect} />

        {/* Row E — movers + positioning */}
        <div id="movers" className="grid scroll-mt-40 grid-cols-1 items-start gap-4 lg:grid-cols-12">
          <Movers market={market} onSelect={onSelect} className="lg:col-span-7" />
          <CrowdPanel market={market} className="lg:col-span-5" />
        </div>

        {/* Row F — macro + news */}
        <MacroPanel market={market} />
        <WatchlistNews market={market} watchlist={watchlist} />
      </div>
    </>
  )
}
