const usd = new Intl.NumberFormat('en-US', {
  style: 'currency',
  currency: 'USD',
  minimumFractionDigits: 2,
  maximumFractionDigits: 2,
})

/** Price with sensible precision for large and micro-cap coins. */
export function fmtPrice(n) {
  if (n == null || Number.isNaN(n)) return '—'
  const abs = Math.abs(n)
  if (abs >= 1) return usd.format(n)
  if (abs >= 0.01) return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 })
  if (abs === 0) return '$0.00'
  const digits = Math.min(10, Math.max(4, Math.ceil(-Math.log10(abs)) + 4))
  return '$' + n.toLocaleString('en-US', { minimumFractionDigits: digits, maximumFractionDigits: digits })
}

/** Short price for tighter spots (ticker, watchlist). */
export function fmtPriceShort(n) {
  if (n == null || Number.isNaN(n)) return '—'
  const abs = Math.abs(n)
  if (abs >= 1) return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
  if (abs >= 0.01) return '$' + n.toLocaleString('en-US', { minimumFractionDigits: 4, maximumFractionDigits: 4 })
  return '$' + n.toPrecision(3)
}

export function fmtPct(n, digits = 2) {
  if (n == null || Number.isNaN(n)) return '—'
  const sign = n > 0 ? '+' : n < 0 ? '−' : ''
  return `${sign}${Math.abs(n).toFixed(digits)}%`
}

export function fmtPctPlain(n, digits = 1) {
  if (n == null || Number.isNaN(n)) return '—'
  return `${Math.abs(n).toFixed(digits)}%`
}

const compact = new Intl.NumberFormat('en-US', {
  notation: 'compact',
  maximumFractionDigits: 2,
})

export function fmtCompact(n) {
  if (n == null || Number.isNaN(n)) return '—'
  return compact.format(n)
}

export function fmtUsdCompact(n) {
  if (n == null || Number.isNaN(n)) return '—'
  return '$' + compact.format(n)
}

export function fmtClock(date, withSeconds = false) {
  return date.toLocaleTimeString('en-GB', {
    hour: '2-digit',
    minute: '2-digit',
    ...(withSeconds ? { second: '2-digit' } : {}),
    hour12: false,
  })
}

export function timeAgo(ms) {
  if (!ms) return '—'
  const s = Math.max(0, Math.floor((Date.now() - ms) / 1000))
  if (s < 5) return 'just now'
  if (s < 60) return `${s}s ago`
  const m = Math.floor(s / 60)
  if (m < 60) return `${m}m ago`
  return `${Math.floor(m / 60)}h ago`
}

export function fmtDateShort(ms) {
  return new Date(ms).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })
}
