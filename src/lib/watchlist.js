/**
 * Shared watchlist (localStorage key cpb:watchlist:v1). Used by the main site,
 * the coin drawer, the News page "My watchlist" filter and the Trading System
 * alerts window, so a star toggled in one place shows up everywhere.
 */
const KEY = 'cpb:watchlist:v1'
const DEFAULTS = ['BTC', 'ETH', 'SOL', 'ZEC', 'ADA', 'NEAR', 'SUI', 'ARB']

let snapshot = null
const listeners = new Set()

function load() {
  try {
    const raw = localStorage.getItem(KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.every((s) => typeof s === 'string')) return parsed
    }
  } catch {
    /* storage can be blocked; fall back to defaults */
  }
  return DEFAULTS
}

function emit() {
  for (const fn of listeners) fn()
}

function save(next) {
  snapshot = next
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* ignore quota / privacy-mode errors */
  }
  emit()
}

export function getWatchlistSnapshot() {
  if (!snapshot) snapshot = load()
  return snapshot
}

export function subscribeWatchlist(fn) {
  listeners.add(fn)
  return () => listeners.delete(fn)
}

export function toggleWatch(symbol) {
  if (!symbol) return
  const cur = getWatchlistSnapshot()
  save(cur.includes(symbol) ? cur.filter((s) => s !== symbol) : [...cur, symbol])
}

export function setWatch(symbol, on) {
  if (!symbol) return
  const cur = getWatchlistSnapshot()
  if (on && !cur.includes(symbol)) save([...cur, symbol])
  else if (!on && cur.includes(symbol)) save(cur.filter((s) => s !== symbol))
}

if (typeof window !== 'undefined') {
  window.addEventListener('storage', (e) => {
    if (e.key === KEY) {
      snapshot = load()
      emit()
    }
  })
}
