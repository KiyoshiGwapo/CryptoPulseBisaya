import { useCallback, useEffect, useRef, useState } from 'react'
import { buildFallbackData, fetchExtras, fetchLiveData } from '../lib/api'
import { buildMarket } from '../lib/market'
import { connectRealtime } from '../lib/realtime'

const REST_REFRESH_MS = 60000
const FLUSH_MS = 1000

/** Overlay streamed price ticks on the last REST coin snapshot. */
function mergeTicks(coins, ticks) {
  if (!coins || ticks.size === 0) return coins
  let touched = false
  const out = coins.map((c) => {
    const tick = ticks.get(c.symbol)
    if (!tick) return c
    touched = true
    const spark = c.sparkline?.length ? [...c.sparkline.slice(0, -1), tick.price] : c.sparkline
    return {
      ...c,
      price: tick.price,
      change24h: Number.isFinite(tick.change24h) ? tick.change24h : c.change24h,
      sparkline: spark,
    }
  })
  return touched ? out : coins
}

const EMPTY_EXTRAS = {
  macro: null,
  macroProvider: null,
  news: null,
  newsProvider: null,
  calendar: null,
  hacks: null,
  hn: null,
  highlights: null,
}

export function useMarketData() {
  const [market, setMarket] = useState(() => {
    const fb = buildFallbackData()
    return buildMarket(fb.coins, fb.fearGreed, fb.global, { source: 'sample', updatedAt: Date.now() })
  })
  const [status, setStatus] = useState('loading') // loading | live | sample
  const [stream, setStream] = useState({ state: 'connecting', provider: null })
  const [refreshing, setRefreshing] = useState(false)

  const baseRef = useRef({ coins: null, fearGreed: null, global: null })
  const extrasRef = useRef({ ...EMPTY_EXTRAS })
  const ticksRef = useRef(new Map())
  const dirtyRef = useRef(false)
  const liveRef = useRef(false)
  const lastRestRef = useRef(0)

  const snapshot = useCallback(() => {
    const base = baseRef.current
    const ex = extrasRef.current
    return buildMarket(mergeTicks(base.coins, ticksRef.current), base.fearGreed, base.global, {
      source: 'live',
      updatedAt: Date.now(),
      macro: ex.macro,
      macroSource: ex.macro ? 'live' : 'sample',
      macroProvider: ex.macroProvider,
      news: ex.news,
      newsSource: ex.news ? 'live' : 'sample',
      newsProvider: ex.newsProvider,
      calendar: ex.calendar,
      hacks: ex.hacks,
      hn: ex.hn,
      highlights: ex.highlights,
    })
  }, [])

  const load = useCallback(
    async (manual = false) => {
      if (manual) setRefreshing(true)
      try {
        const live = await fetchLiveData()
        if (live) {
          lastRestRef.current = Date.now()
          baseRef.current = {
            coins: live.coins,
            fearGreed: live.fearGreed ?? baseRef.current.fearGreed,
            global: live.global ?? baseRef.current.global,
          }
          liveRef.current = true
          setMarket(snapshot())
          setStatus('live')
        } else {
          setStatus((s) => (s === 'live' ? 'live' : 'sample'))
        }
      } catch {
        setStatus((s) => (s === 'live' ? 'live' : 'sample'))
      } finally {
        if (manual) setRefreshing(false)
      }
    },
    [snapshot],
  )

  const loadExtras = useCallback(async () => {
    let extras
    try {
      extras = await fetchExtras()
    } catch {
      extras = null
    }
    if (!extras) return
    const prev = extrasRef.current
    extrasRef.current = {
      macro: extras.macro ?? prev.macro,
      macroProvider: extras.macro ? extras.macroProvider : prev.macroProvider,
      news: extras.news ?? prev.news,
      newsProvider: extras.news ? extras.newsProvider : prev.newsProvider,
      calendar: extras.calendar ?? prev.calendar,
      hacks: extras.hacks ?? prev.hacks,
      hn: extras.hn ?? prev.hn,
      highlights: extras.highlights ?? prev.highlights,
    }
    if (liveRef.current) {
      setMarket(snapshot())
    } else {
      const ex = extrasRef.current
      setMarket((m) => ({
        ...m,
        macro: ex.macro ?? m.macro,
        news: ex.news ?? m.news,
        macroSource: ex.macro ? 'live' : m.macroSource,
        newsSource: ex.news ? 'live' : m.newsSource,
        macroProvider: ex.macroProvider,
        newsProvider: ex.newsProvider,
        calendar: ex.calendar?.events ?? m.calendar,
        halving: ex.calendar?.halving ?? m.halving,
        calendarSource: ex.calendar ? 'live' : m.calendarSource,
        calendarProvider: ex.calendar?.provider ?? m.calendarProvider,
        hacks: ex.hacks ?? m.hacks,
        hacksSource: ex.hacks ? 'live' : m.hacksSource,
        hn: ex.hn ?? m.hn,
        hnSource: ex.hn ? 'live' : m.hnSource,
        highlights: ex.highlights ?? m.highlights,
        highlightsSource: ex.highlights ? 'live' : m.highlightsSource,
      }))
    }
  }, [snapshot])

  useEffect(() => {
    load()
    loadExtras()

    const disconnect = connectRealtime({
      onTick: (symbol, tick) => {
        ticksRef.current.set(symbol, tick)
        dirtyRef.current = true
      },
      onState: setStream,
    })

    // Push streamed ticks into React state once per second, not on every trade.
    const flush = setInterval(() => {
      if (!dirtyRef.current || !liveRef.current) return
      dirtyRef.current = false
      setMarket(snapshot())
    }, FLUSH_MS)

    const timer = setInterval(() => {
      if (document.visibilityState !== 'visible') return
      // While the live feed is down, lastRestRef is stale, so this retries every 15s.
      if (Date.now() - lastRestRef.current < REST_REFRESH_MS) return
      load()
      loadExtras()
    }, 15000)

    const onVisible = () => {
      if (document.visibilityState === 'visible' && Date.now() - lastRestRef.current > REST_REFRESH_MS) {
        load()
        loadExtras()
      }
    }
    document.addEventListener('visibilitychange', onVisible)

    return () => {
      disconnect()
      clearInterval(flush)
      clearInterval(timer)
      document.removeEventListener('visibilitychange', onVisible)
    }
  }, [load, loadExtras, snapshot])

  const refresh = useCallback(async () => {
    await load(true)
    loadExtras()
  }, [load, loadExtras])

  return { market, status, stream, refreshing, refresh }
}
