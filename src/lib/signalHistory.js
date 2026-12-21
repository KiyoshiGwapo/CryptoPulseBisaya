/**
 * Signal history and hit rate for the DESK Signal Ladder.
 *
 * While /trading is open, one compact snapshot is saved every 15 s to
 * localStorage key cpb:ts:sighist:v1: the live spot price of each coin plus
 * the score of every Signal Ladder row. Later, evaluateSignalHistory checks
 * what the real price did 5 and 15 minutes after each sample.
 *
 * Call rule: score >= 65 is an UP call (LONG lean), score <= 35 is a DOWN call
 * (SHORT lean), anything in between is no call. A hit means the price moved
 * the called way. Samples overlap in time, so they are not independent trades.
 */
const KEY = 'cpb:ts:sighist:v1'

export const SIGHIST_RULES = {
  sampleMs: 15000,
  keepMs: 2.5 * 3600 * 1000,
  upScore: 65,
  downScore: 35,
  toleranceMs: 30000,
  horizons: [
    { key: '5m', label: '5 MIN', ms: 300000 },
    { key: '15m', label: '15 MIN', ms: 900000 },
  ],
}

function load(now = Date.now()) {
  try {
    const raw = JSON.parse(localStorage.getItem(KEY) || '[]')
    if (!Array.isArray(raw)) return []
    return raw
      .filter((s) => s && Number.isFinite(s.t) && s.p && typeof s.p === 'object' && Array.isArray(s.s) && now - s.t <= SIGHIST_RULES.keepMs + 60000)
      .map((s) => ({ t: s.t, p: s.p, s: s.s }))
  } catch {
    return []
  }
}

export function readSignalHistory(now = Date.now()) {
  return load(now)
}

export function clearSignalHistory() {
  try {
    localStorage.removeItem(KEY)
  } catch {
    /* ignore */
  }
}

/**
 * Save one snapshot when 15 s have passed since the last one. Returns the new
 * history array, or null when the call was throttled or there is no data.
 */
export function recordSignalSnapshot(now, spot, rows) {
  if (!spot || !Array.isArray(rows) || !rows.length) return null
  const hist = load(now)
  const last = hist[hist.length - 1]
  if (last && now - last.t < SIGHIST_RULES.sampleMs - 1500) return null
  const prices = {}
  for (const sym of ['BTC', 'ETH', 'SOL', 'XRP']) if (spot[sym] > 0) prices[sym] = spot[sym]
  if (!Object.keys(prices).length) return null
  const snap = { t: now, p: prices, s: rows.map((r) => [r.id, r.score]) }
  const next = [...hist, snap].filter((s) => now - s.t <= SIGHIST_RULES.keepMs)
  try {
    localStorage.setItem(KEY, JSON.stringify(next))
  } catch {
    /* quota / private mode: history simply does not persist */
  }
  return next
}

function forwardPrice(snaps, start, target) {
  for (let j = start + 1; j < snaps.length; j++) {
    const s = snaps[j]
    if (s.t < target - 1500) continue
    return s.t <= target + SIGHIST_RULES.toleranceMs ? s : null
  }
  return null
}

export function evaluateSignalHistory(snaps, now = Date.now()) {
  const { upScore, downScore, horizons } = SIGHIST_RULES
  const rows = {}
  const overall = { samples: 0, n: {}, hits: {} }
  for (const hz of horizons) {
    overall.n[hz.key] = 0
    overall.hits[hz.key] = 0
  }
  const list = Array.isArray(snaps) ? snaps : []
  for (let i = 0; i < list.length; i++) {
    const s = list[i]
    for (const [id, score] of s.s || []) {
      const dir = score >= upScore ? 1 : score <= downScore ? -1 : 0
      if (!dir) continue
      const coin = String(id).split('-')[0]
      const p0 = s.p?.[coin]
      if (!(p0 > 0)) continue
      let meta = rows[id]
      if (!meta) {
        meta = { id, coin, samples: 0, moves: {}, n: {}, hits: {} }
        for (const hz of horizons) {
          meta.n[hz.key] = 0
          meta.hits[hz.key] = 0
          meta.moves[hz.key] = 0
        }
        rows[id] = meta
      }
      meta.samples++
      overall.samples++
      for (const hz of horizons) {
        const target = s.t + hz.ms
        if (target > now) continue
        const fwd = forwardPrice(list, i, target)
        const p1 = fwd?.p?.[coin]
        if (!(p1 > 0)) continue
        const signedBps = ((p1 - p0) / p0) * dir * 1e4
        meta.n[hz.key]++
        overall.n[hz.key]++
        meta.moves[hz.key] += signedBps
        if (signedBps > 0) {
          meta.hits[hz.key]++
          overall.hits[hz.key]++
        }
      }
    }
  }
  const out = Object.values(rows)
    .filter((r) => r.samples > 0)
    .map((r) => {
      const moves = {}
      for (const hz of horizons) moves[hz.key] = r.n[hz.key] ? r.moves[hz.key] / r.n[hz.key] : null
      return { ...r, moves }
    })
    .sort((a, b) => b.samples - a.samples)
  return {
    rows: out,
    overall,
    since: list[0]?.t || null,
    latest: list[list.length - 1]?.t || null,
    snapshots: list.length,
  }
}
