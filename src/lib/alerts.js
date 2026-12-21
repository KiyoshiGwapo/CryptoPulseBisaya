/**
 * Browser alerts: price alerts (live Coinbase spot) and funding alerts (live
 * MEXC / Bitunix funding). Everything stays in localStorage key cpb:alerts:v1.
 * There is no server: checks run while a CryptoPulse tab is open.
 *
 * Alert: { id, kind: 'price' | 'funding', coin, exchange, above, value, createdAt }
 * Price value is USD. Funding value is percent per funding interval (0.01 = 0.01%).
 * An alert fires once: it moves from alerts to history.
 */
export const ALERT_COINS = ['BTC', 'ETH', 'SOL', 'XRP']
export const FUNDING_EXCHANGES = ['MEXC', 'BITUNIX']
export const ALERT_KEY = 'cpb:alerts:v1'
const EVT = 'cpb:alerts-change'
export const ALERT_FIRED_EVT = 'cpb:alert-fired'

let snapshot = null
const listeners = new Set()

let quotes = { price: {}, funding: {}, at: 0 }
const quoteListeners = new Set()

let audioCtx = null

function fresh() {
  return { alerts: [], history: [], sound: true, notify: false }
}

function load() {
  try {
    const p = JSON.parse(localStorage.getItem(ALERT_KEY) || 'null')
    if (!p || typeof p !== 'object') return fresh()
    return {
      alerts: Array.isArray(p.alerts)
        ? p.alerts.filter(
            (a) =>
              a &&
              typeof a.id === 'string' &&
              typeof a.value === 'number' &&
              Number.isFinite(a.value) &&
              ALERT_COINS.includes(a.coin) &&
              (a.kind === 'price' || (a.kind === 'funding' && FUNDING_EXCHANGES.includes(a.exchange))),
          )
        : [],
      history: Array.isArray(p.history) ? p.history.slice(0, 30) : [],
      sound: p.sound !== false,
      notify: !!p.notify,
    }
  } catch {
    return fresh()
  }
}

function emit() {
  for (const fn of listeners) fn()
}

function persist(next) {
  snapshot = next
  try {
    localStorage.setItem(ALERT_KEY, JSON.stringify(next))
  } catch {
    /* ignore quota / privacy-mode errors */
  }
  emit()
}

export function getAlertSnapshot() {
  if (!snapshot) snapshot = load()
  return snapshot
}

export function subscribeAlerts(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function addAlert({ kind, coin, above = true, value, exchange = null }) {
  if (!ALERT_COINS.includes(coin) || !Number.isFinite(value)) return null
  if (kind === 'price' && value <= 0) return null
  if (kind === 'funding' && !FUNDING_EXCHANGES.includes(exchange)) return null
  const cur = getAlertSnapshot()
  const ex = kind === 'funding' ? exchange : null
  const dup = cur.alerts.find((a) => a.kind === kind && a.coin === coin && (a.exchange || null) === ex && !!a.above === !!above && a.value === value)
  if (dup) return dup
  const alert = {
    id: `a-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
    kind,
    coin,
    exchange: ex,
    above: !!above,
    value,
    createdAt: Date.now(),
  }
  persist({ ...cur, alerts: [...cur.alerts, alert] })
  return alert
}

export function removeAlert(id) {
  const cur = getAlertSnapshot()
  persist({ ...cur, alerts: cur.alerts.filter((a) => a.id !== id) })
}

export function clearAlertHistory() {
  const cur = getAlertSnapshot()
  persist({ ...cur, history: [] })
}

export function setAlertSound(on) {
  const cur = getAlertSnapshot()
  persist({ ...cur, sound: !!on })
  if (on) unlockSound()
}

export function setAlertNotify(on) {
  const cur = getAlertSnapshot()
  persist({ ...cur, notify: !!on })
}

/* ---------- live quotes shared by the watcher and the alert window ---------- */

export function getLiveQuotes() {
  return quotes
}

export function subscribeQuotes(fn) {
  quoteListeners.add(fn)
  return () => quoteListeners.delete(fn)
}

export function setLiveQuotes(patch) {
  const next = { ...quotes, at: Date.now() }
  if (patch.price) next.price = { ...quotes.price, ...patch.price }
  if (patch.funding) next.funding = { ...quotes.funding, ...patch.funding }
  quotes = next
  for (const fn of quoteListeners) fn()
}

/* ---------- firing: history, sound, browser notification, toast event ---------- */

export const moneyText = (v) => `$${Number(v).toLocaleString('en-US', { maximumFractionDigits: v >= 100 ? 2 : 4 })}`
export const rateText = (v) => `${v >= 0 ? '+' : ''}${Number(v).toFixed(4)}%`

function describe(alert, detail) {
  if (alert.kind === 'price') {
    return `${alert.coin} price is ${alert.above ? 'above' : 'below'} ${moneyText(alert.value)} (now ${moneyText(detail.price)})`
  }
  return `${alert.coin} funding on ${alert.exchange} is ${alert.above ? 'above' : 'below'} ${rateText(alert.value)} (now ${rateText(detail.fundingPct)})`
}

/** Create or resume the audio context. Call it from a click so sound is allowed. */
export function unlockSound() {
  try {
    const AC = window.AudioContext || window.webkitAudioContext
    if (!AC) return false
    if (!audioCtx) audioCtx = new AC()
    if (audioCtx.state === 'suspended') audioCtx.resume()
    return true
  } catch {
    return false
  }
}

function beep() {
  try {
    if (!unlockSound()) return
    const t = audioCtx.currentTime
    ;[
      [0, 880],
      [1, 1318.5],
    ].forEach(([i, freq]) => {
      const osc = audioCtx.createOscillator()
      const gain = audioCtx.createGain()
      osc.type = 'sine'
      osc.frequency.value = freq
      const at = t + i * 0.18
      gain.gain.setValueAtTime(0.0001, at)
      gain.gain.exponentialRampToValueAtTime(0.22, at + 0.02)
      gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.16)
      osc.connect(gain).connect(audioCtx.destination)
      osc.start(at)
      osc.stop(at + 0.18)
    })
  } catch {
    /* audio blocked */
  }
}

export function playAlertTone() {
  beep()
}

function systemNotify(entry) {
  try {
    if (typeof Notification === 'undefined' || Notification.permission !== 'granted') return
    new Notification(`CryptoPulse alert · ${entry.coin}`, { body: entry.text, icon: '/icon-192.png', tag: entry.id })
  } catch {
    /* notification blocked */
  }
}

export async function askNotifyPermission() {
  if (typeof Notification === 'undefined') return 'unsupported'
  try {
    const p = await Notification.requestPermission()
    setAlertNotify(p === 'granted')
    return p
  } catch {
    return Notification.permission
  }
}

/** Move a fired alert from alerts to history, then notify (toast, sound, browser). */
export function markAlertFired(id, detail = {}) {
  const cur = getAlertSnapshot()
  const alert = cur.alerts.find((a) => a.id === id)
  if (!alert) return null
  const entry = {
    id: `h-${Date.now()}-${Math.random().toString(36).slice(2, 5)}`,
    alertId: alert.id,
    kind: alert.kind,
    coin: alert.coin,
    exchange: alert.exchange || null,
    above: alert.above,
    value: alert.value,
    price: detail.price ?? null,
    fundingPct: detail.fundingPct ?? null,
    text: describe(alert, detail),
    at: Date.now(),
  }
  persist({ ...cur, alerts: cur.alerts.filter((a) => a.id !== id), history: [entry, ...cur.history].slice(0, 30) })
  if (cur.sound) beep()
  systemNotify(entry)
  try {
    window.dispatchEvent(new CustomEvent(ALERT_FIRED_EVT, { detail: entry }))
  } catch {
    /* ignore */
  }
  return entry
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === ALERT_KEY) {
      snapshot = load()
      emit()
    }
  })
}
