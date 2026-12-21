import { useEffect, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { Bell, BellRing } from 'lucide-react'
import {
  ALERT_COINS,
  FUNDING_EXCHANGES,
  addAlert,
  askNotifyPermission,
  clearAlertHistory,
  getAlertSnapshot,
  getLiveQuotes,
  moneyText,
  playAlertTone,
  rateText,
  removeAlert,
  setAlertSound,
  setLiveQuotes,
  subscribeAlerts,
  subscribeQuotes,
  unlockSound,
} from '../lib/alerts'
import { getWatchlistSnapshot, subscribeWatchlist, toggleWatch } from '../lib/watchlist'
import { connectFutures } from '../lib/futuresStream'
import { timeAgo } from '../lib/format'
import './alerts.css'

/**
 * Alerts window: set price alerts (live Coinbase spot) and funding alerts
 * (live MEXC / Bitunix funding), star coins for the watchlist, and see fired
 * alerts. Rendered on document.body so it works on the main site and on
 * /trading. Alerts are checked in the browser tab only; no server is involved.
 */

function alertText(a) {
  return a.kind === 'price'
    ? `${a.coin} price ${a.above ? 'above' : 'below'} ${moneyText(a.value)}`
    : `${a.coin} funding on ${a.exchange} ${a.above ? 'above' : 'below'} ${rateText(a.value)}`
}

function AlertsDialog({ onClose, prefill }) {
  const st = useSyncExternalStore(subscribeAlerts, getAlertSnapshot)
  const watchlist = useSyncExternalStore(subscribeWatchlist, getWatchlistSnapshot)
  const quotes = useSyncExternalStore(subscribeQuotes, getLiveQuotes)

  const [kind, setKind] = useState(prefill?.kind === 'funding' ? 'funding' : 'price')
  const [coin, setCoin] = useState(ALERT_COINS.includes(prefill?.coin) ? prefill.coin : 'BTC')
  const [exchange, setExchange] = useState(FUNDING_EXCHANGES.includes(prefill?.exchange) ? prefill.exchange : 'MEXC')
  const [above, setAbove] = useState(prefill?.above !== false)
  const [value, setValue] = useState(() =>
    prefill?.value != null && Number.isFinite(Number(prefill.value))
      ? String(prefill.kind === 'funding' ? Number(prefill.value).toFixed(4) : Number(prefill.value))
      : '',
  )
  const [msg, setMsg] = useState('')
  const [perm, setPerm] = useState(() => (typeof Notification !== 'undefined' ? Notification.permission : 'unsupported'))

  // Esc closes; keep the page behind from scrolling while open.
  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [onClose])

  // Live funding for the coin + exchange picked in the funding tab.
  useEffect(() => {
    if (kind !== 'funding') return undefined
    let last = 0
    const key = `${exchange}:${coin}`
    const close = connectFutures({
      exchange,
      coin,
      onQuote: (q) => {
        if (q.fundingPct === undefined || !Number.isFinite(q.fundingPct)) return
        const now = Date.now()
        if (now - last < 900 && quotes.funding[key]) return
        last = now
        setLiveQuotes({ funding: { [key]: { pct: q.fundingPct, exchange, coin } } })
      },
    })
    return close
  }, [kind, exchange, coin])

  const price = quotes.price[coin]
  const fundKey = `${exchange}:${coin}`
  const fund = quotes.funding[fundKey]
  const liveText =
    kind === 'price'
      ? price > 0
        ? `LIVE ${coin} ${moneyText(price)}`
        : `WAITING FOR LIVE ${coin} PRICE`
      : fund
        ? `LIVE ${exchange} ${coin} FUNDING ${rateText(fund.pct)}`
        : `CONNECTING TO ${exchange} ${coin} FEED`

  const pickKind = (k) => {
    setKind(k)
    setValue('')
    setMsg('')
  }
  const pickCoin = (c) => {
    setCoin(c)
    setValue('')
    setMsg('')
  }
  const pickExchange = (x) => {
    setExchange(x)
    setValue('')
    setMsg('')
  }
  const useLive = () => {
    if (kind === 'price' && price > 0) setValue(String(+price.toFixed(price >= 100 ? 2 : 4)))
    else if (kind === 'funding' && fund) setValue(fund.pct.toFixed(4))
    setMsg('')
  }

  const submit = (e) => {
    e.preventDefault()
    setMsg('')
    const v = parseFloat(value)
    if (!Number.isFinite(v)) {
      setMsg(kind === 'price' ? 'Enter a price in USD, for example 100000.' : 'Enter a funding rate in percent, for example 0.05 or -0.02.')
      return
    }
    if (kind === 'price' && v <= 0) {
      setMsg('Price must be more than 0.')
      return
    }
    unlockSound()
    const added = addAlert({ kind, coin, exchange: kind === 'funding' ? exchange : null, above, value: v })
    if (!added) {
      setMsg('Could not save this alert. Check the value and try again.')
      return
    }
    const nowHit =
      kind === 'price' ? price > 0 && ((above && price >= v) || (!above && price <= v)) : fund && ((above && fund.pct >= v) || (!above && fund.pct <= v))
    setMsg(nowHit ? 'Alert saved. The condition is already true now, so it may fire at once.' : 'Alert saved. Keep this tab open so it can fire.')
    setValue('')
  }

  const enableNotify = async () => {
    const p = await askNotifyPermission()
    setPerm(typeof Notification !== 'undefined' ? Notification.permission : p)
  }

  return (
    <div
      className="ac-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Alerts"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="ac-card">
        <header className="ac-head">
          <Bell size={15} color="#4aa3ff" />
          <span className="ac-title">ALERTS</span>
          <span className="ac-sub">PRICE · FUNDING · BROWSER ONLY</span>
          <span className={`ac-badge ${st.alerts.length ? '' : 'is-zero'}`}>{st.alerts.length} ACTIVE</span>
          <button type="button" className="ac-close" onClick={onClose} title="Close (Esc)" aria-label="Close alerts">
            ✕
          </button>
        </header>

        <div className="ac-body">
          <div className="ac-section">
            <span className="ac-label">Watchlist · star coins for the News page filter and this window</span>
            <div className="ac-coins">
              {ALERT_COINS.map((s) => {
                const on = watchlist.includes(s)
                const p = quotes.price[s]
                return (
                  <button
                    key={s}
                    type="button"
                    className={`ac-coin ${on ? 'is-star' : ''}`}
                    onClick={() => toggleWatch(s)}
                    aria-pressed={on}
                    title={on ? `Remove ${s} from your watchlist` : `Add ${s} to your watchlist`}
                  >
                    <span className={`ac-star ${on ? 'is-on' : ''}`}>★</span>
                    <span>{s}</span>
                    <span className="ac-coin-px">{p > 0 ? moneyText(p) : '—'}</span>
                  </button>
                )
              })}
            </div>
          </div>

          <div className="ac-section">
            <div className="ac-tabs" role="tablist" aria-label="Alert type">
              <button type="button" role="tab" aria-selected={kind === 'price'} className={`ac-tab ${kind === 'price' ? 'is-active' : ''}`} onClick={() => pickKind('price')}>
                PRICE ALERT
              </button>
              <button type="button" role="tab" aria-selected={kind === 'funding'} className={`ac-tab ${kind === 'funding' ? 'is-active' : ''}`} onClick={() => pickKind('funding')}>
                FUNDING ALERT
              </button>
            </div>

            <form className="ac-form" onSubmit={submit}>
              <div className="ac-row">
                <span className="ac-label">COIN</span>
                {ALERT_COINS.map((s) => (
                  <button key={s} type="button" className={`ac-coin ${coin === s ? 'is-active' : ''}`} onClick={() => pickCoin(s)} aria-pressed={coin === s}>
                    {s}
                  </button>
                ))}
              </div>

              {kind === 'funding' && (
                <div className="ac-row">
                  <span className="ac-label">EXCHANGE</span>
                  {FUNDING_EXCHANGES.map((x) => (
                    <button key={x} type="button" className={`ac-coin ${exchange === x ? 'is-active' : ''}`} onClick={() => pickExchange(x)} aria-pressed={exchange === x}>
                      {x === 'BITUNIX' ? 'BITUNIX PRO' : x}
                    </button>
                  ))}
                </div>
              )}

              <div className="ac-row">
                <span className="ac-label">WHEN IT IS</span>
                <button type="button" className={`ac-coin ${above ? 'is-active' : ''}`} onClick={() => setAbove(true)} aria-pressed={above}>
                  ABOVE
                </button>
                <button type="button" className={`ac-coin ${!above ? 'is-active' : ''}`} onClick={() => setAbove(false)} aria-pressed={!above}>
                  BELOW
                </button>
              </div>

              <div className="ac-row">
                <label className="ac-field">
                  <span className="ac-label">{kind === 'price' ? `PRICE IN USD (${coin})` : `FUNDING IN % PER INTERVAL (${coin})`}</span>
                  <input
                    className="ac-input"
                    type="number"
                    step="any"
                    inputMode="decimal"
                    value={value}
                    onChange={(e) => setValue(e.target.value)}
                    placeholder={kind === 'price' ? (price > 0 ? `LIVE ${moneyText(price)}` : 'e.g. 100000') : fund ? `LIVE ${fund.pct.toFixed(4)}` : 'e.g. 0.0500'}
                    aria-label="Alert value"
                  />
                </label>
                <button type="button" className="ac-btn is-ghost" onClick={useLive} disabled={kind === 'price' ? !(price > 0) : !fund} title="Fill the box with the live value">
                  USE LIVE
                </button>
                <button type="submit" className="ac-btn is-add">
                  SET ALERT
                </button>
              </div>

              <div className="ac-live">
                <span className="ac-live-dot" />
                <b>{liveText}</b>
                <span>{kind === 'price' ? 'Coinbase spot · checked on every tick' : 'Funding from the exchange public feed'}</span>
              </div>

              {msg && <p className="ac-msg">{msg}</p>}
              <p className="ac-hint">
                {kind === 'price'
                  ? 'The alert fires once when the live price crosses your level. It then moves to the fired list below.'
                  : 'Funding is paid between longs and shorts, usually every 4 to 8 hours. Positive means longs pay shorts; negative means shorts pay longs. The alert fires once when the rate crosses your level.'}{' '}
                Checks run only while a CryptoPulse tab is open.
              </p>
            </form>
          </div>

          <div className="ac-section">
            <div className="ac-switches">
              {perm === 'granted' ? (
                <span className="ac-switch is-on">BROWSER NOTIFICATIONS ON</span>
              ) : perm === 'unsupported' ? (
                <span className="ac-switch">BROWSER NOTIFICATIONS NOT SUPPORTED</span>
              ) : (
                <button type="button" className="ac-btn" onClick={enableNotify}>
                  {perm === 'denied' ? 'NOTIFICATIONS BLOCKED · CHECK BROWSER SETTINGS' : 'ENABLE BROWSER NOTIFICATIONS'}
                </button>
              )}
              <label className={`ac-switch ${st.sound ? 'is-on' : ''}`}>
                <input type="checkbox" checked={st.sound} onChange={(e) => setAlertSound(e.target.checked)} />
                SOUND
              </label>
              <button type="button" className="ac-btn is-ghost" onClick={() => playAlertTone()}>
                TEST SOUND
              </button>
            </div>
          </div>

          <div>
            <span className="ac-label">ACTIVE ALERTS ({st.alerts.length})</span>
            {st.alerts.length ? (
              <ul className="ac-list" style={{ marginTop: 6 }}>
                {st.alerts.map((a) => (
                  <li key={a.id} className={`ac-item ${a.kind === 'funding' ? 'is-funding' : ''}`}>
                    <BellRing size={13} color={a.kind === 'funding' ? '#f5a524' : '#4aa3ff'} />
                    <span className="ac-item-text">
                      {alertText(a)}
                      <span className="ac-item-meta">
                        {a.kind === 'price' ? 'PRICE · COINBASE SPOT' : `FUNDING · ${a.exchange}`} · SET {timeAgo(a.createdAt).toUpperCase()}
                      </span>
                    </span>
                    <button type="button" className="ac-x" onClick={() => removeAlert(a.id)} title="Remove this alert">
                      REMOVE
                    </button>
                  </li>
                ))}
              </ul>
            ) : (
              <p className="ac-empty" style={{ marginTop: 6 }}>
                No active alerts. Set one above. Price alerts cover BTC, ETH, SOL and XRP.
              </p>
            )}
          </div>

          {st.history.length > 0 && (
            <div>
              <div className="ac-history-head">
                <span className="ac-label">FIRED ALERTS ({st.history.length})</span>
                <button type="button" className="ac-x" onClick={clearAlertHistory}>
                  CLEAR
                </button>
              </div>
              <ul className="ac-list" style={{ marginTop: 6 }}>
                {st.history.slice(0, 8).map((h) => (
                  <li key={h.id} className="ac-item is-done">
                    <span className="ac-item-text">
                      {h.text}
                      <span className="ac-item-meta">FIRED {timeAgo(h.at).toUpperCase()}</span>
                    </span>
                  </li>
                ))}
              </ul>
            </div>
          )}

          <p className="ac-foot">
            Alerts run in this browser tab only, so keep the tab open. They stay in this browser and no data leaves this device. Sound and browser notifications are optional. This is market information only, not financial advice.
          </p>
        </div>
      </div>
    </div>
  )
}

export function AlertsModal({ open, onClose, prefill = null }) {
  if (!open) return null
  return createPortal(<AlertsDialog onClose={onClose} prefill={prefill} />, document.body)
}
