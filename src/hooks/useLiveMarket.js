import { useEffect, useState } from 'react'
import { connectMarketStream, fetchMinuteCandles, DESK_SYMBOLS } from '../lib/marketStream'
import { createLiveDesk } from '../lib/liveDesk'
import { TICK_MS } from '../lib/quantLab'
import { buildNewsSignals } from '../lib/newsSignal'

const NEWS_REFRESH_MS = 120000
const NEWS_TIMEOUT_MS = 20000

async function getJson(url) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), NEWS_TIMEOUT_MS)
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { accept: 'application/json' } })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

/**
 * useLiveMarket — real market data for the whole Trading System page.
 * One public WebSocket (Coinbase, Kraken fallback) for BTC, ETH, SOL and XRP,
 * plus real 1-minute candles for history. Returns
 *   { desk, lab, feed, newsSignals }
 * desk: data for every DESK panel (null until the first real prices arrive)
 * lab:  Quant Lab snapshot (10 models on BTC-USD)
 * feed: { state: 'connecting' | 'live' | 'off', provider }
 * newsSignals: per-coin RSS news read built from /api/news/coins + /api/highlights
 *              (refreshed every 2 min; null until the first answer arrives)
 */
export function useLiveMarket() {
  const [data, setData] = useState({ desk: null, lab: null })
  const [feed, setFeed] = useState({ state: 'connecting', provider: null })
  const [newsSignals, setNewsSignals] = useState(null)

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

  // News read for the signal ladder and the BTC 1H setup. Same wire and keyword
  // sentiment model as the News page. Failures keep the last good read.
  useEffect(() => {
    let dead = false
    const load = async () => {
      try {
        const [newsRes, hlRes] = await Promise.allSettled([getJson('/api/news/coins'), getJson('/api/highlights')])
        if (dead) return
        const items = newsRes.status === 'fulfilled' ? newsRes.value?.items : null
        if (!Array.isArray(items) || !items.length) return
        const highlights = hlRes.status === 'fulfilled' ? hlRes.value?.items : null
        setNewsSignals(buildNewsSignals(items, highlights))
      } catch {
        /* keep the last news read */
      }
    }
    load()
    const id = setInterval(() => {
      if (document.visibilityState === 'visible') load()
    }, NEWS_REFRESH_MS)
    return () => {
      dead = true
      clearInterval(id)
    }
  }, [])

  return { ...data, feed, newsSignals }
}
