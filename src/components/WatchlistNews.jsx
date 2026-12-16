import { PanelHead } from './ui'
import { Link } from './Link'
import { NewsWire } from './NewsWire'

/** Headlines that mention a coin on the user's watchlist. */
export function WatchlistNews({ market, watchlist }) {
  const set = new Set(watchlist)
  const items = (market.news || []).filter((n) => (n.tags || []).some((t) => set.has(t))).slice(0, 6)
  return (
    <section className="panel p-5 sm:p-6">
      <PanelHead
        label="Watchlist news"
        title="Headlines for your coins"
        sub={watchlist.join(' · ') || 'Star a coin to follow it.'}
        right={<Link to="/news" className="text-[12px] font-semibold text-glow hover:underline">All news →</Link>}
      />
      <div className="mt-3">
        <NewsWire items={items} empty="No headlines mention your watchlist coins right now." />
      </div>
    </section>
  )
}
