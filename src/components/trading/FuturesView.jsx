import { useEffect, useRef, useState } from 'react'
import { Panel } from './Panel'
import { Flash } from './Flash'
import { Btc1hSetup } from './Btc1hSetup'
import { PositionPanel } from './PositionPanel'
import { Kv, LineChart } from './QuantLab'
import { useFutures } from '../../hooks/useFutures'
import { FUTURES_EXCHANGES, FUTURES_COINS } from '../../lib/futuresStream'

/**
 * FUTURES view of the Trading System page: live perpetual-futures data from the
 * exchange you trade on (MEXC or Bitunix), read-only public feeds, no keys.
 */

const PREF_KEY = 'cpb:ts:futures'

function readPref() {
  try {
    const p = JSON.parse(localStorage.getItem(PREF_KEY) || '{}')
    return {
      exchange: FUTURES_EXCHANGES.includes(p.exchange) ? p.exchange : 'MEXC',
      coin: FUTURES_COINS.includes(p.coin) ? p.coin : 'BTC',
    }
  } catch {
    return { exchange: 'MEXC', coin: 'BTC' }
  }
}

/* ---------- formatters ---------- */

const dp = (v) => (v >= 1000 ? 1 : v >= 10 ? 2 : 4)
const price = (v) => (v == null ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: dp(v), maximumFractionDigits: dp(v) }))
const usdBig = (v) => {
  if (v == null) return '—'
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`
  return `$${Math.round(v).toLocaleString('en-US')}`
}
const coins = (v, coin) => (v == null ? '—' : `${v >= 1000 ? Math.round(v).toLocaleString('en-US') : v.toFixed(v >= 10 ? 1 : 3)} ${coin}`)
const bps = (v, d = 2) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(d)} BPS`)
const pct = (v, d = 4) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(d)}%`)
const tone = (v) => (v == null ? 'dim' : v >= 0 ? 'green' : 'red')

function countdown(ms) {
  if (ms == null) return '—'
  const s = Math.floor(ms / 1000)
  const h = Math.floor(s / 3600)
  const m = Math.floor((s % 3600) / 60)
  const ss = s % 60
  return `${String(h).padStart(2, '0')}:${String(m).padStart(2, '0')}:${String(ss).padStart(2, '0')}`
}

/* ---------- controls ---------- */

function Toggle({ options, value, onChange, label }) {
  return (
    <div className="ts-view-tabs" role="tablist" aria-label={label}>
      {options.map((o) => (
        <button key={o} type="button" role="tab" aria-selected={value === o} className={`ts-view-tab ${value === o ? 'is-active' : ''}`} onClick={() => onChange(o)}>
          {o === 'BITUNIX' ? 'BITUNIX PRO' : o}
        </button>
      ))}
    </div>
  )
}

function FeedState({ feed, snap }) {
  const live = feed.state === 'live'
  return (
    <span className={`ts-lab-feed ${live ? 'is-live' : 'is-wait'}`}>
      <span className="ts-lab-feed-dot" />
      {live ? `LIVE · ${feed.exchange}` : feed.state === 'off' ? `${feed.exchange} OFFLINE · RETRYING` : `CONNECTING · ${feed.exchange}`}
      {live && snap && <b>{snap.pair}</b>}
    </span>
  )
}

/* ---------- cards ---------- */

function PriceCard({ s }) {
  return (
    <Panel
      title="PERP PRICE"
      subtitle={`${s.pair} PERPETUAL`}
      badge={s.exchange}
      badgeTone="cyan"
      help={[
        'This is the live perpetual futures price on the exchange you picked. LAST TRADE is the newest fill. MARK PRICE is the price used to value the position and find the liquidation level.',
        'BEST BID and BEST ASK are the top of the order book. SPREAD is the gap between them. A wide spread means it costs more to enter and exit right now.',
      ]}
    >
      <div className="ts-fut-body">
        <span className="ts-kv-label">LAST TRADE</span>
        <Flash value={s.last} className="ts-fut-big">{price(s.last)}</Flash>
        <div className="ts-fut-kvs">
          <Kv label="MARK PRICE" value={s.mark} display={price(s.mark)} tone="cyan" />
          <Kv label="INDEX PRICE" value={s.index} display={price(s.index)} tone="dim" />
          <Kv label="BEST BID" value={s.bid} display={price(s.bid)} tone="green" />
          <Kv label="BEST ASK" value={s.ask} display={price(s.ask)} tone="red" />
          <Kv label="SPREAD" value={s.spreadUsd} display={s.spreadUsd == null ? '—' : `$${s.spreadUsd.toFixed(s.last >= 100 ? 2 : 4)}`} tone="amber" />
          <Kv label={s.changeLabel} value={s.changePct} display={pct(s.changePct, 2)} tone={tone(s.changePct)} />
        </div>
      </div>
    </Panel>
  )
}

function FundingCard({ s, onAlert }) {
  const payer = s.fundingPct == null ? '—' : s.fundingPct > 0 ? 'LONGS PAY SHORTS' : s.fundingPct < 0 ? 'SHORTS PAY LONGS' : 'NOBODY PAYS'
  return (
    <Panel
      title="FUNDING"
      subtitle={s.intervalH ? `EVERY ${s.intervalH} H` : 'RATE'}
      badge={payer}
      badgeTone={s.fundingPct > 0 ? 'red' : s.fundingPct < 0 ? 'green' : 'grey'}
      help={[
        'Funding is a small fee paid between long and short traders, usually every 4 to 8 hours. Positive funding means longs pay shorts; negative funding means shorts pay longs.',
        'Very high funding means many traders are long and paying to stay in. Use the + ALERT button to get a browser alert when the rate crosses a level you set.',
      ]}
    >
      <div className="ts-fut-body">
        <div className="ts-row" style={{ justifyContent: 'space-between' }}>
          <span className="ts-kv-label">CURRENT RATE / INTERVAL</span>
          {onAlert && (
            <button type="button" className="ts-mini-btn" onClick={onAlert} title={`Set a funding alert for ${s.coin} on ${s.exchange}`}>
              + ALERT
            </button>
          )}
        </div>
        <Flash value={s.fundingPct} className={`ts-fut-big ts-${tone(s.fundingPct)}`}>{pct(s.fundingPct)}</Flash>
        <div className="ts-fut-kvs">
          <Kv label="NEXT FUNDING IN" value={Math.floor((s.countdownMs || 0) / 1000)} display={countdown(s.countdownMs)} tone="amber" />
          <Kv label="AT (UTC)" value={s.nextFunding} display={s.nextFunding ? new Date(s.nextFunding).toISOString().slice(11, 16) : '—'} tone="dim" />
          <Kv label="ANNUALISED" value={s.annualPct} display={pct(s.annualPct, 2)} tone={tone(s.annualPct)} />
          <Kv
            label="ON $10,000 POSITION"
            value={s.fundingPct}
            display={s.fundingPct == null ? '—' : `$${Math.abs(s.fundingPct * 100).toFixed(2)} / ${s.intervalH || '?'}H`}
            tone="white"
          />
        </div>
      </div>
    </Panel>
  )
}

function OpenInterestCard({ s }) {
  if (!s.oiAvailable) {
    return (
      <Panel
        title="OPEN INTEREST"
        subtitle="TOTAL OPEN CONTRACTS"
        badge="NOT PUBLISHED"
        badgeTone="grey"
        help={[
          'Open interest is the total number of open futures contracts. Rising open interest means new money is entering; falling open interest means traders are closing.',
          'Bitunix does not publish this number in its public feed, so it stays empty here instead of being guessed. Switch to MEXC to see it live.',
        ]}
      >
        <div className="ts-fut-body ts-fut-na">
          <p>Bitunix&apos;s public API does not publish open interest for this pair, so it is not shown here rather than guessed.</p>
          <p>Switch to MEXC to see live open interest.</p>
        </div>
      </Panel>
    )
  }
  return (
    <Panel
      title="OPEN INTEREST"
      subtitle="TOTAL OPEN CONTRACTS"
      badge="LIVE"
      badgeTone="green"
      help={[
        'Open interest is the total number of open futures contracts, shown in coins and in USD at the mark price. MEXC is the only exchange here that publishes it.',
        'The 1 min and 5 min changes show if money is entering or leaving. A price rise with rising open interest is stronger than a price rise with falling open interest.',
      ]}
    >
      <div className="ts-fut-body">
        <span className="ts-kv-label">OPEN INTEREST</span>
        <Flash value={s.oiCoins} className="ts-fut-big">{coins(s.oiCoins, s.coin)}</Flash>
        <div className="ts-fut-kvs">
          <Kv label="VALUE (MARK)" value={s.oiUsd} display={usdBig(s.oiUsd)} tone="cyan" />
          <Kv label="CHANGE 1 MIN" value={s.oiChange1m} display={s.oiChange1m == null ? 'COLLECTING' : `${s.oiChange1m >= 0 ? '+' : ''}${coins(s.oiChange1m, s.coin)}`} tone={tone(s.oiChange1m)} />
          <Kv label="CHANGE 5 MIN" value={s.oiChange5m} display={s.oiChange5m == null ? 'COLLECTING' : `${s.oiChange5m >= 0 ? '+' : ''}${coins(s.oiChange5m, s.coin)}`} tone={tone(s.oiChange5m)} />
        </div>
        <div className="ts-fut-spark">{s.oiHist.length > 1 && <LineChart lines={[{ data: s.oiHist, color: '#4aa3ff', glow: true }]} />}</div>
      </div>
    </Panel>
  )
}

function BasisCard({ s }) {
  return (
    <Panel
      title="BASIS"
      subtitle="PERP vs SPOT"
      badge="LIVE"
      badgeTone="amber"
      help={[
        'Basis is the gap between the perpetual price and the spot index, in basis points (0.01%). Above 0 means the perp trades higher than spot, which usually means buyers are paying up.',
        'The Coinbase spot line is in USD and the perp is in USDT, so that gap also holds the small USDT/USD difference. Mark premium compares the mark price with the index.',
      ]}
    >
      <div className="ts-fut-body">
        <span className="ts-kv-label">PERP vs {s.exchange} INDEX</span>
        <Flash value={s.basisIdx} className={`ts-fut-big ts-${tone(s.basisIdx)}`}>{bps(s.basisIdx)}</Flash>
        <div className="ts-fut-kvs">
          <Kv label="MARK PREMIUM" value={s.premium} display={bps(s.premium)} tone={tone(s.premium)} />
          <Kv label="vs COINBASE SPOT" value={s.basisSpot} display={bps(s.basisSpot)} tone={tone(s.basisSpot)} />
          <Kv label="COINBASE SPOT" value={s.spot} display={s.spot ? price(s.spot) : '—'} tone="dim" />
        </div>
        <p className="ts-fut-note">Above 0: the perp trades higher than spot (buyers paying up). Coinbase spot is in USD and the perp in USDT, so that gap also contains the USDT/USD difference.</p>
      </div>
    </Panel>
  )
}

function BasisChart({ s }) {
  const idx = s.basisHist.map((h) => h.idx).filter((v) => v != null)
  const spot = s.basisHist.map((h) => h.spot).filter((v) => v != null)
  const prem = s.basisHist.map((h) => h.prem).filter((v) => v != null)
  const lines = []
  if (spot.length > 1) lines.push({ data: spot, color: 'rgba(245,165,36,0.8)', width: 1 })
  if (prem.length > 1) lines.push({ data: prem, color: 'rgba(232,238,247,0.55)', width: 1, dash: '3 3' })
  if (idx.length > 1) lines.push({ data: idx, color: '#4aa3ff', width: 1.5, glow: true })
  return (
    <Panel
      title="BASIS HISTORY"
      subtitle="LAST 5 MIN · 1 S POINTS · BPS"
      badge={`${s.basisHist.length} S`}
      badgeTone="grey"
      className="ts-fut-wide"
      help={[
        'One point per second for the last 5 minutes. The blue line is the perp price against the exchange index. The amber line is the perp against Coinbase spot. The dashed line is the mark premium.',
        'When the blue line stays above zero, the perp is richer than spot. A quick spike that fades shows short-lived buying pressure.',
      ]}
    >
      <div className="ts-lab-viz">
        {lines.length > 0 && <LineChart lines={lines} refs={[{ value: 0, color: 'rgba(52,232,158,0.4)' }]} />}
        <span className="ts-lab-tag">BLUE = PERP vs INDEX · AMBER = vs COINBASE SPOT · DASHED = MARK PREMIUM</span>
      </div>
    </Panel>
  )
}

function FlowCard({ s }) {
  const share = s.buyShare
  return (
    <Panel
      title="24 H · FLOW"
      subtitle={s.exchange}
      badge="LIVE"
      badgeTone="green"
      help={[
        'These are the last 24 hours of real trades on this pair: the high, the low, and the traded volume in coins and in USDT.',
        'BUY SHARE 60 S is the part of the last minute of volume that buyers started. Above 50% means buyers are more active right now.',
      ]}
    >
      <div className="ts-fut-body">
        <div className="ts-fut-kvs">
          <Kv label="24H HIGH" value={s.high24} display={price(s.high24)} tone="green" />
          <Kv label="24H LOW" value={s.low24} display={price(s.low24)} tone="red" />
          <Kv label={`24H VOL (${s.coin})`} value={s.baseVol24} display={s.baseVol24 == null ? '—' : Math.round(s.baseVol24).toLocaleString('en-US')} />
          <Kv label="24H VOL (USDT)" value={s.quoteVol24} display={usdBig(s.quoteVol24)} tone="cyan" />
          <Kv label="TRADES 60 S" value={s.trades60} display={s.trades60.toLocaleString('en-US')} tone="dim" />
          <Kv label="BUY SHARE 60 S" value={share} display={share == null ? '—' : `${(share * 100).toFixed(0)}%`} tone={share == null ? 'dim' : share >= 0.5 ? 'green' : 'red'} />
        </div>
        <div className="ts-fut-flowbar" aria-hidden="true">
          <span className="is-buy" style={{ width: `${((share ?? 0.5) * 100).toFixed(1)}%` }} />
          <span className="is-sell" />
        </div>
        <div className="ts-row ts-tiny ts-mute">
          <span className="ts-green">BUY {coins(s.buy60, s.coin)}</span>
          <span className="ts-red">SELL {coins(s.sell60, s.coin)}</span>
        </div>
      </div>
    </Panel>
  )
}

function TapeCard({ s }) {
  return (
    <Panel
      title="PERP TRADES"
      subtitle={`${s.pair} · EVERY PRINT`}
      badge="LIVE"
      badgeTone="green"
      help={[
        'Every real trade on this perpetual contract, newest first. PRICE is the trade price, SIZE is the amount in coins, and SIDE is whether a buyer or a seller started the trade.',
        'A run of large trades on one side shows who is pushing the price right now.',
      ]}
    >
      <div className="ts-tape-table ts-fut-tape">
        <div className="ts-tape-head">
          <span>PRICE</span>
          <span>SIZE ({s.coin})</span>
          <span>SIDE</span>
        </div>
        {s.trades.map((r) => (
          <div key={r.id} className="ts-tape-row">
            <span>{price(r.price)}</span>
            <span>{r.size >= 1 ? r.size.toFixed(2) : r.size.toFixed(4)}</span>
            <span className={r.side > 0 ? 'is-green' : 'is-red'}>{r.side > 0 ? 'BUY' : 'SELL'}</span>
          </div>
        ))}
      </div>
    </Panel>
  )
}

/* ---------- view ---------- */

export function FuturesView({ spot, newsSignals, onNews, prefill = null, onFundingAlert }) {
  const [pref, setPref] = useState(readPref)
  const spotRef = useRef(undefined)
  spotRef.current = spot?.[pref.coin]
  const { snap, feed } = useFutures(pref.exchange, pref.coin, spotRef)
  const news = newsSignals?.symbols?.[pref.coin] || null
  const newsText = news?.available
    ? `NEWS ${pref.coin} ${news.label} ${news.bias > 0 ? '+' : ''}${news.bias} · ${news.count} ${news.count === 1 ? 'STORY' : 'STORIES'}`
    : `NEWS ${pref.coin} — NO MATCH`

  const update = (next) => {
    const p = { ...pref, ...next }
    setPref(p)
    try {
      localStorage.setItem(PREF_KEY, JSON.stringify(p))
    } catch {
      /* private mode */
    }
  }

  // A TAKE click on the DESK Signal Ladder jumps here with the coin picked.
  useEffect(() => {
    if (!prefill?.coin || !FUTURES_COINS.includes(prefill.coin)) return
    setPref((prev) => {
      if (prev.coin === prefill.coin) return prev
      const next = { ...prev, coin: prefill.coin }
      try {
        localStorage.setItem(PREF_KEY, JSON.stringify(next))
      } catch {
        /* private mode */
      }
      return next
    })
  }, [prefill?.at, prefill?.coin])

  return (
    <div className="ts-fut">
      <div className="ts-fut-bar">
        <span className="ts-fut-bar-label">EXCHANGE</span>
        <Toggle label="Exchange" options={FUTURES_EXCHANGES} value={pref.exchange} onChange={(exchange) => update({ exchange })} />
        <span className="ts-fut-bar-label">COIN</span>
        <Toggle label="Coin" options={FUTURES_COINS} value={pref.coin} onChange={(coin) => update({ coin })} />
        <FeedState feed={feed} snap={snap} />
        {news?.available ? (
          <button
            type="button"
            className={`ts-fut-news ts-fut-news-btn ${news.bias > 0 ? 'is-up' : news.bias < 0 ? 'is-down' : ''}`}
            onClick={() => onNews?.(pref.coin)}
            title="Show the top headlines behind this news read"
          >
            {newsText} ▸
          </button>
        ) : (
          <span className={`ts-fut-news`} title={`No matching RSS news for ${pref.coin} in the last 5 days.`}>
            {newsText}
          </span>
        )}
        <span className="ts-fut-bar-note">PUBLIC DATA · READ-ONLY · NO API KEYS · NO ORDERS</span>
      </div>

      {!snap ? (
        <div className="ts-fut-wait">
          <p>
            Connecting to {pref.exchange === 'BITUNIX' ? 'Bitunix Pro' : 'MEXC'} {pref.coin}/USDT perpetual…
          </p>
        </div>
      ) : (
        <>
          <PriceCard s={snap} />
          <FundingCard
            s={snap}
            onAlert={() => onFundingAlert?.({ exchange: snap.exchange, coin: snap.coin, fundingPct: snap.fundingPct })}
          />
          <OpenInterestCard s={snap} />
          <BasisCard s={snap} />
          <BasisChart s={snap} />
          <FlowCard s={snap} />
          <TapeCard s={snap} />
          <PositionPanel s={snap} prefill={prefill} />
        </>
      )}
      <Btc1hSetup news={newsSignals?.symbols?.BTC} onNews={onNews} />
    </div>
  )
}
