import { useCallback, useEffect, useRef, useState } from 'react'
import { buildFallbackData, fetchLiveData } from '../lib/api'
import { buildMarket } from '../lib/market'

const REFRESH_MS = 120000

export function useMarketData() {
  const [market, setMarket] = useState(() => {
    const fb = buildFallbackData()
    return buildMarket(fb.coins, fb.fearGreed, fb.global, { source: 'sample', updatedAt: Date.now() })
  })
  const [status, setStatus] = useState('loading') // loading | live | sample
  const [refreshing, setRefreshing] = useState(false)
  const lastFng = useRef(market.fearGreed)

  const load = useCallback(async (manual = false) => {
    if (manual) setRefreshing(true)
    try {
      const live = await fetchLiveData()
      if (live) {
        lastFng.current = live.fearGreed
        setMarket(
          buildMarket(live.coins, live.fearGreed ?? lastFng.current, live.global, {
            source: 'live',
            updatedAt: Date.now(),
          }),
        )
        setStatus('live')
      } else {
        setStatus((s) => (s === 'live' ? 'live' : 'sample'))
      }
    } catch {
      setStatus((s) => (s === 'live' ? 'live' : 'sample'))
    } finally {
      setRefreshing(false)
    }
  }, [])

  useEffect(() => {
    let alive = true
    load()
    const timer = setInterval(() => {
      if (alive && document.visibilityState === 'visible') load()
    }, REFRESH_MS)
    return () => {
      alive = false
      clearInterval(timer)
    }
  }, [load])

  return { market, status, refreshing, refresh: () => load(true) }
}
