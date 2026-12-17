import { useEffect, useState } from 'react'
import { connectMarketStream, fetchMinuteCandles, DESK_SYMBOLS } from '../lib/marketStream'
import { createLiveDesk } from '../lib/liveDesk'
import { TICK_MS } from '../lib/quantLab'

/**
 * useLiveMarket — real market data for the whole Trading System page.
 * One public WebSocket (Coinbase, Kraken fallback) for BTC, ETH, SOL and XRP,
 * plus real 1-minute candles for history. Returns
 *   { desk, lab, feed }
 * desk: data for every DESK panel (null until the first real prices arrive)
 * lab:  Quant Lab snapshot (10 models on BTC-USD)
 * feed: { state: 'connecting' | 'live' | 'off', provider }
 */
export function useLiveMarket() {
  const [data, setData] = useState({ desk: null, lab: null })
  const [feed, setFeed] = useState({ state: 'connecting', provider: null })

  useEffect(() => {
    const engine = createLiveDesk()
    const abort = new AbortController()

    for (const sym of DESK_SYMBOLS) {
      fetchMinuteCandles(sym, abort.signal).then((candles) => engine.seedCandles(sym, candles.slice(-60)))
    }

    const close = connectMarketStream({
      onBook: engine.onBook,
      onTrade: engine.onTrade,
      onStats: engine.onStats,
      onState: (st) => {
        engine.onFeedState(st)
        setFeed(st)
      },
    })

    const timer = setInterval(() => {
      const next = engine.tick(Date.now())
      if (next) setData((prev) => ({ desk: next.desk, lab: next.lab || prev.lab }))
    }, TICK_MS)

    return () => {
      abort.abort()
      clearInterval(timer)
      close()
    }
  }, [])

  return { ...data, feed }
}
