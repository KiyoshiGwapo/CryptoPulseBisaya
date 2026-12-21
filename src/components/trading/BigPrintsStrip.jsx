/**
 * Big prints strip: every real trade of $100,000 or more across BTC, ETH, SOL
 * and XRP, newest first, with the exchange and side. Data comes from the live
 * Coinbase / Kraken stream in src/lib/liveDesk.js. Nothing is simulated.
 */

const money = (v) => `$${Math.round(v).toLocaleString('en-US')}`
const px = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: v >= 1000 ? 2 : 4 })
const size = (v) => (v >= 1 ? v.toFixed(3) : v.toFixed(4))
const utc = (t) => new Date(t).toISOString().slice(11, 19)

export function BigPrintsStrip({ prints }) {
  const list = Array.isArray(prints) ? prints.slice(0, 8) : []
  return (
    <div className="ts-bigprints" role="region" aria-label="Big prints of $100,000 or more across BTC, ETH, SOL and XRP">
      <span className="ts-bigprints-label">◆ BIG PRINTS ≥ $100K</span>
      {list.length ? (
        <div className="ts-bigprints-list">
          {list.map((p) => (
            <span key={p.id} className="ts-bp-item">
              <b>{p.venue}</b> <span className={p.side === 'BUY' ? 'ts-green' : 'ts-red'}>{p.side}</span> {size(p.size)} {p.sym} @ {px(p.price)}{' '}
              <span className="ts-amber">{money(p.notional)}</span> <span className="ts-mute">{utc(p.t)} UTC</span>
            </span>
          ))}
        </div>
      ) : (
        <span className="ts-bp-empty">WAITING FOR A SINGLE TRADE OVER $100,000 ACROSS BTC · ETH · SOL · XRP</span>
      )}
    </div>
  )
}
