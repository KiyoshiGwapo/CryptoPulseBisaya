/**
 * Derives dashboard-wide statistics from the coin list and sentiment feed.
 */
import { MACRO, NEWS } from './fallback'

export const TONE = {
  rose: '#fb7185',
  amber: '#fbbf24',
  lime: '#c9f64f',
  slate: '#94a3b8',
}

const clamp = (n, lo, hi) => Math.max(lo, Math.min(hi, n))

export function avg(arr) {
  if (!arr.length) return 0
  return arr.reduce((a, b) => a + b, 0) / arr.length
}

export function capWeighted(coins, key) {
  let num = 0
  let den = 0
  for (const c of coins) {
    const w = c.marketCap || 0
    if (!w || !Number.isFinite(c[key])) continue
    num += c[key] * w
    den += w
  }
  return den ? num / den : 0
}

export function fngTone(value) {
  if (value < 25) return { label: 'Extreme fear', tone: 'rose' }
  if (value < 45) return { label: 'Fear', tone: 'amber' }
  if (value < 56) return { label: 'Neutral', tone: 'slate' }
  if (value < 75) return { label: 'Greed', tone: 'lime' }
  return { label: 'Extreme greed', tone: 'lime' }
}

export function moodBand(score) {
  if (score < 46) return { label: 'BEARISH', tone: 'rose' }
  if (score < 56) return { label: 'NEUTRAL', tone: 'amber' }
  return { label: 'BULLISH', tone: 'lime' }
}

export function buildMarket(
  coins,
  fearGreed,
  globalOverride,
  {
    source = 'sample',
    updatedAt = Date.now(),
    macro = null,
    news = null,
    macroSource = 'sample',
    newsSource = 'sample',
    macroProvider = null,
    newsProvider = null,
    calendar = null,
    hacks = null,
    hn = null,
    highlights = null,
  } = {},
) {
  const n = coins.length || 1
  const sum = (key) => coins.reduce((a, c) => a + (c[key] || 0), 0)
  const btc = coins.find((c) => c.symbol === 'BTC')
  const eth = coins.find((c) => c.symbol === 'ETH')

  const totalMcap = globalOverride?.totalMcap ?? sum('marketCap')
  const totalVolume = globalOverride?.totalVolume ?? sum('volume24h')
  const btcDominance = globalOverride?.btcDominance ?? (btc ? (btc.marketCap / totalMcap) * 100 : 0)
  const ethDominance = globalOverride?.ethDominance ?? (eth ? (eth.marketCap / totalMcap) * 100 : 0)

  const cap1h = capWeighted(coins, 'change1h')
  const cap24 = globalOverride?.mcapChange24h ?? capWeighted(coins, 'change24h')
  const cap7d = capWeighted(coins, 'change7d')

  const advancing = coins.filter((c) => c.change24h > 0).length
  const declining = coins.filter((c) => c.change24h < 0).length
  const breadth = Math.round((advancing / n) * 100)

  const fngSeries = fearGreed?.length ? fearGreed : []
  const fngNow = fngSeries.length ? fngSeries[fngSeries.length - 1].value : 50
  const fngPrev = fngSeries.length > 1 ? fngSeries[fngSeries.length - 2].value : fngNow
  const fng30 = fngSeries.map((d) => d.value)
  const fngMin = fng30.length ? Math.min(...fng30) : 0
  const fngMax = fng30.length ? Math.max(...fng30) : 100

  const moveScore = Math.round(clamp(50 + cap24 * 7, 0, 100))
  const trendScore = Math.round(clamp(50 + cap7d * 5, 0, 100))

  const factors = [
    {
      key: 'fng',
      label: 'Fear & Greed',
      weight: 30,
      score: Math.round(fngNow),
      value: `${Math.round(fngNow)} · ${fngTone(fngNow).label}`,
      note: `${fngNow - fngPrev >= 0 ? '+' : '−'}${Math.abs(fngNow - fngPrev)} vs yesterday · 30d ${Math.round(fngMin)}–${Math.round(fngMax)}`,
    },
    {
      key: 'breadth',
      label: 'Breadth 24h',
      weight: 25,
      score: breadth,
      value: `${breadth}%`,
      note: `${advancing} of ${coins.length} coins up today`,
    },
    {
      key: 'move',
      label: '24h move',
      weight: 25,
      score: moveScore,
      value: `${cap24 >= 0 ? '+' : '−'}${Math.abs(cap24).toFixed(2)}%`,
      note: 'Cap-weighted average',
    },
    {
      key: 'trend',
      label: '7d trend',
      weight: 20,
      score: trendScore,
      value: `${cap7d >= 0 ? '+' : '−'}${Math.abs(cap7d).toFixed(2)}%`,
      note: 'Cap-weighted average',
    },
  ]

  const score = Math.round(factors.reduce((a, f) => a + f.score * f.weight, 0) / 100)

  const gainers = [...coins]
    .filter((c) => c.change24h > 0)
    .sort((a, b) => b.change24h - a.change24h)
    .slice(0, 5)
  const losers = [...coins]
    .filter((c) => c.change24h < 0)
    .sort((a, b) => a.change24h - b.change24h)
    .slice(0, 5)

  // Simple positioning model derived from momentum (clearly a model, not exchange data).
  const majors = ['BTC', 'ETH', 'SOL', 'XRP', 'BNB', 'DOGE']
    .map((s) => coins.find((c) => c.symbol === s))
    .filter(Boolean)
  const crowd = majors.map((c) => {
    const longShare = Math.round(clamp(50 + c.change24h * 5 + c.change7d * 1.4, 24, 82))
    const funding = (c.change24h * 0.018 + c.change7d * 0.004 + (c.symbol === 'BTC' ? 0.012 : 0)) * 100
    return {
      symbol: c.symbol,
      name: c.name,
      color: c.color,
      longShare,
      funding,
    }
  })
  const avgLong = Math.round(avg(crowd.map((c) => c.longShare)))
  const avgFunding = avg(crowd.map((c) => c.funding))

  return {
    source,
    updatedAt,
    coins,
    fearGreed: fngSeries,
    fngNow,
    mood: {
      score,
      ...moodBand(score),
      sentiment: fngTone(fngNow),
      factors,
      summary: {
        btc24: btc?.change24h ?? 0,
        btc7d: btc?.change7d ?? 0,
        breadth,
        cap1h,
        btcDominance,
      },
    },
    global: {
      totalMcap,
      totalVolume,
      btcDominance,
      ethDominance,
      cap1h,
      cap24,
      cap7d,
      volumeToMcap: totalMcap ? (totalVolume / totalMcap) * 100 : 0,
    },
    breadth: { advancing, declining, total: coins.length, pct: breadth },
    gainers,
    losers,
    crowd: { rows: crowd, avgLong, avgFunding },
    macro: macro ?? MACRO,
    macroSource,
    macroProvider,
    news: news ?? NEWS,
    newsSource,
    newsProvider,
    calendar: calendar?.events ?? [],
    halving: calendar?.halving ?? null,
    calendarSource: calendar ? 'live' : 'sample',
    calendarProvider: calendar?.provider ?? null,
    hacks: hacks ?? null,
    hacksSource: hacks ? 'live' : 'sample',
    hn: hn ?? [],
    hnSource: hn ? 'live' : 'sample',
    highlights: highlights ?? null,
    highlightsSource: highlights ? 'live' : 'sample',
  }
}
