import { useEffect, useRef, useState } from 'react'
import { BellRing, X } from 'lucide-react'
import {
  ALERT_COINS,
  ALERT_FIRED_EVT,
  getAlertSnapshot,
  markAlertFired,
  setLiveQuotes,
  subscribeAlerts,
} from '../lib/alerts'
import { connectMarketStream } from '../lib/marketStream'
import { connectFutures } from '../lib/futuresStream'

/**
 * Global alert watcher. Mounted once in App.
 *  - Price alerts: one read-only Coinbase stream (Kraken fallback) for BTC, ETH, SOL, XRP.
 *    Every book update checks the alerts; the shared quote store is refreshed once a second
 *    so open alert windows do not re-render fast.
 *  - Funding alerts: one read-only MEXC / Bitunix stream per exchange + coin that has an
 *    active funding alert.
 * When an alert fires it moves to history and a toast shows (plus sound and browser
 * notification when allowed). Checks run only while this tab is open.
 */

function checkPriceAlerts(sym, mid) {
  const st = getAlertSnapshot()
  const hits = st.alerts.filter(
    (a) => a.kind === 'price' && a.coin === sym && ((a.above && mid >= a.value) || (!a.above && mid <= a.value)),
  )
  for (const a of hits) markAlertFired(a.id, { price: mid })
}

function checkFundingAlerts(exchange, coin, pct) {
  const st = getAlertSnapshot()
  const hits = st.alerts.filter(
    (a) =>
      a.kind === 'funding' &&
      a.coin === coin &&
      a.exchange === exchange &&
      ((a.above && pct >= a.value) || (!a.above && pct <= a.value)),
  )
  for (const a of hits) markAlertFired(a.id, { fundingPct: pct })
}

export function AlertWatcher() {
  const [toasts, setToasts] = useState([])
  const pricesRef = useRef({})
  const [fundKey, setFundKey] = useState('')

  // Price stream for the four alert coins.
  useEffect(() => {
    const close = connectMarketStream({
      symbols: ALERT_COINS,
      onBook: (sym, book) => {
        const mid = (book.bid + book.ask) / 2
        if (!(mid > 0)) return
        pricesRef.current[sym] = mid
        checkPriceAlerts(sym, mid)
      },
    })
    const flush = setInterval(() => {
      const price = {}
      for (const s of ALERT_COINS) if (pricesRef.current[s] > 0) price[s] = pricesRef.current[s]
      if (Object.keys(price).length) setLiveQuotes({ price })
    }, 1000)
    return () => {
      close()
      clearInterval(flush)
    }
  }, [])

  // Which exchange + coin pairs need a funding stream?
  useEffect(() => {
    const sync = () => {
      const st = getAlertSnapshot()
      const key = [...new Set(st.alerts.filter((a) => a.kind === 'funding' && a.exchange && a.coin).map((a) => `${a.exchange}:${a.coin}`))]
        .sort()
        .join(',')
      setFundKey((prev) => (prev === key ? prev : key))
    }
    sync()
    return subscribeAlerts(sync)
  }, [])

  useEffect(() => {
    if (!fundKey) return undefined
    const pairs = fundKey.split(',').map((k) => {
      const [exchange, coin] = k.split(':')
      return { exchange, coin }
    })
    const closes = pairs.map(({ exchange, coin }) =>
      connectFutures({
        exchange,
        coin,
        onQuote: (q) => {
          if (q.fundingPct === undefined || !Number.isFinite(q.fundingPct)) return
          checkFundingAlerts(exchange, coin, q.fundingPct)
        },
      }),
    )
    return () => {
      for (const c of closes) c()
    }
  }, [fundKey])

  // Toasts for fired alerts.
  useEffect(() => {
    const onFire = (e) => {
      const entry = e.detail
      if (!entry) return
      setToasts((prev) => [...prev.filter((t) => t.id !== entry.id), entry].slice(-4))
      setTimeout(() => setToasts((prev) => prev.filter((t) => t.id !== entry.id)), 15000)
    }
    window.addEventListener(ALERT_FIRED_EVT, onFire)
    return () => window.removeEventListener(ALERT_FIRED_EVT, onFire)
  }, [])

  const dismiss = (id) => setToasts((prev) => prev.filter((t) => t.id !== id))

  if (!toasts.length) return null
  return (
    <div
      className="pointer-events-none fixed right-3 top-[76px] z-[130] flex w-[min(360px,calc(100vw-24px))] flex-col gap-2"
      aria-live="polite"
    >
      {toasts.map((t) => (
        <div
          key={t.id}
          className="fade-in pointer-events-auto flex items-start gap-3 rounded-2xl border border-glow/35 bg-[#0b111c] p-3.5 shadow-2xl shadow-black/60"
        >
          <span className="mt-0.5 grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-glow/15 text-glow">
            <BellRing size={15} />
          </span>
          <div className="min-w-0 flex-1">
            <div className="text-[10px] font-semibold uppercase tracking-[0.16em] text-glow">Alert · {t.coin}</div>
            <div className="mt-0.5 text-[12.5px] leading-snug text-slate-100">{t.text}</div>
          </div>
          <button
            type="button"
            onClick={() => dismiss(t.id)}
            aria-label="Dismiss alert"
            className="text-slate-500 transition hover:text-white"
          >
            <X size={14} />
          </button>
        </div>
      ))}
    </div>
  )
}
