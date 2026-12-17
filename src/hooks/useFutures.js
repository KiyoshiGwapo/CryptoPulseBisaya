import { useEffect, useRef, useState } from 'react'
import { connectFutures } from '../lib/futuresStream'

/**
 * useFutures(exchange, coin, spotRef) — live perp data for the FUTURES view.
 * exchange: 'MEXC' | 'BITUNIX'; coin: 'BTC' | 'ETH' | 'SOL' | 'XRP';
 * spotRef.current: Coinbase spot mid (USD) for the same coin, or undefined.
 * Everything resets when the exchange or coin changes.
 */

const TICK_MS = 500
const HIST_SEC = 300 // basis / OI history kept for the charts

export function useFutures(exchange, coin, spotRef) {
  const [snap, setSnap] = useState(null)
  const [feed, setFeed] = useState({ state: 'connecting', exchange })

  useEffect(() => {
    let alive = true
    const quote = {}
    const trades = [] // newest first, for the tape
    const recent = [] // last 60 s, for flow
    const basisHist = [] // { idx, spot, prem } every second
    const oiHist = [] // { t, oi } every 5 s
    let meta = null // MEXC: { contractSize, nextSettleTime, collectCycle }
    let seq = 0
    let lastSecond = 0
    let lastOiSample = 0
    setSnap(null)
    setFeed({ state: 'connecting', exchange })

    // MEXC funding time + contract size come from our own read-only /api route (the browser can't call MEXC REST).
    async function loadMeta() {
      if (exchange !== 'MEXC') return
      try {
        const res = await fetch('/api/futures/mexc')
        if (!res.ok) return
        const body = await res.json()
        const m = body?.coins?.[coin]
        if (alive && m && m.contractSize > 0) meta = m
      } catch {
        /* keep the last good copy */
      }
    }
    loadMeta()
    const metaTimer = setInterval(loadMeta, 60000)

    const close = connectFutures({
      exchange,
      coin,
      getContractSize: () => meta?.contractSize,
      onState: (st) => alive && setFeed(st),
      onQuote: (q) => {
        for (const [k, v] of Object.entries(q)) if (v !== undefined) quote[k] = v
      },
      onTrade: (t) => {
        const row = { ...t, id: `f${++seq}` }
        trades.unshift(row)
        if (trades.length > 14) trades.pop()
        recent.push(row)
      },
    })

    const timer = setInterval(() => {
      const now = Date.now()
      if (!(quote.last > 0) && !(quote.mark > 0)) return
      while (recent.length && now - recent[0].t > 60000) recent.shift()

      const last = quote.last ?? quote.mark
      const spot = spotRef.current
      const basisIdx = quote.index > 0 ? ((last - quote.index) / quote.index) * 1e4 : null
      const premium = quote.index > 0 && quote.mark > 0 ? ((quote.mark - quote.index) / quote.index) * 1e4 : null
      const basisSpot = spot > 0 ? ((last - spot) / spot) * 1e4 : null

      const sec = Math.floor(now / 1000)
      if (sec !== lastSecond) {
        lastSecond = sec
        basisHist.push({ idx: basisIdx, spot: basisSpot, prem: premium })
        if (basisHist.length > HIST_SEC) basisHist.shift()
      }

      // funding: Bitunix pushes the next time; MEXC comes from /api, rolled forward if it has passed
      let nextFunding = quote.nextFunding
      let intervalH = quote.fundingIntervalH
      if (exchange === 'MEXC' && meta) {
        intervalH = meta.collectCycle
        nextFunding = meta.nextSettleTime
        const step = intervalH * 3600000
        if (step > 0) while (nextFunding <= now) nextFunding += step
      }
      const fundingPct = quote.fundingPct
      const perDay = intervalH > 0 ? 24 / intervalH : null
      const annualPct = fundingPct != null && perDay ? fundingPct * perDay * 365 : null

      // open interest (MEXC only: Bitunix's public API does not publish it)
      let oiCoins = null
      if (exchange === 'MEXC' && meta && quote.oiContracts > 0) oiCoins = quote.oiContracts * meta.contractSize
      if (oiCoins != null && now - lastOiSample >= 5000) {
        lastOiSample = now
        oiHist.push({ t: now, oi: oiCoins })
        if (oiHist.length > 720) oiHist.shift() // 1 hour
      }
      const oiAgo = (ms) => {
        if (oiHist.length < 2) return null
        const target = now - ms
        const old = oiHist.find((p) => p.t >= target)
        if (!old || now - old.t < ms * 0.8) return null
        return oiCoins - old.oi
      }

      let buy = 0
      let sell = 0
      for (const t of recent) {
        if (t.side > 0) buy += t.size
        else sell += t.size
      }

      setSnap({
        exchange,
        coin,
        pair: exchange === 'MEXC' ? `${coin}_USDT` : `${coin}USDT`,
        last,
        mark: quote.mark,
        index: quote.index,
        bid: quote.bid,
        ask: quote.ask,
        spreadUsd: quote.ask > 0 && quote.bid > 0 ? quote.ask - quote.bid : null,
        spot,
        basisIdx,
        premium,
        basisSpot,
        fundingPct,
        annualPct,
        intervalH,
        nextFunding,
        countdownMs: nextFunding ? Math.max(0, nextFunding - now) : null,
        oiCoins,
        oiUsd: oiCoins != null && quote.mark > 0 ? oiCoins * quote.mark : null,
        oiChange5m: oiAgo(5 * 60000),
        oiChange1m: oiAgo(60000),
        oiHist: oiHist.slice(-120).map((p) => p.oi),
        oiAvailable: exchange === 'MEXC',
        high24: quote.high24,
        low24: quote.low24,
        baseVol24: quote.baseVol24,
        quoteVol24: quote.quoteVol24,
        changePct: quote.changePct,
        changeLabel: quote.changeLabel || '24H CHG',
        buy60: buy,
        sell60: sell,
        buyShare: buy + sell > 0 ? buy / (buy + sell) : null,
        trades60: recent.length,
        trades: trades.slice(),
        basisHist: basisHist.slice(),
        now,
      })
    }, TICK_MS)

    return () => {
      alive = false
      clearInterval(timer)
      clearInterval(metaTimer)
      close()
    }
  }, [exchange, coin, spotRef])

  return { snap, feed }
}
