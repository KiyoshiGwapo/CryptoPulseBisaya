import { coinColor } from './colors'
import { buildFallbackCoins, buildFallbackFearGreed, makeSparkline } from './fallback'

const TIMEOUT_MS = 9000

async function getJson(url) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), TIMEOUT_MS)
  try {
    const res = await fetch(url, { signal: ctrl.signal, headers: { accept: 'application/json' } })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.json()
  } finally {
    clearTimeout(timer)
  }
}

function downsample(arr, target = 56) {
  if (!Array.isArray(arr) || arr.length === 0) return []
  if (arr.length <= target) return arr.slice()
  const step = (arr.length - 1) / (target - 1)
  const out = []
  for (let i = 0; i < target; i++) out.push(arr[Math.round(i * step)])
  out[out.length - 1] = arr[arr.length - 1]
  return out
}

const MARKETS_URL =
  'https://api.coingecko.com/api/v3/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=true&price_change_percentage=1h%2C24h%2C7d'
const GLOBAL_URL = 'https://api.coingecko.com/api/v3/global'
const FNG_URL = 'https://api.alternative.me/fng/?limit=31&format=json'

// Prefer our own cached proxy routes (Worker in production, Vite middleware in dev).
// Fall back to calling the public APIs directly when the proxy is not there.
const PROXY_URLS = { markets: '/api/markets', global: '/api/global', fng: '/api/fng' }
const DIRECT_URLS = { markets: MARKETS_URL, global: GLOBAL_URL, fng: FNG_URL }

function fetchBundle(urls) {
  return Promise.allSettled([getJson(urls.markets), getJson(urls.global), getJson(urls.fng)])
}

function mapCoins(rows) {
  return rows
    .filter((c) => c && c.current_price != null)
    .map((c, i) => {
      const symbol = (c.symbol || '').toUpperCase()
      const price = c.current_price
      const change7d = c.price_change_percentage_7d_in_currency ?? 0
      const rawSpark = c.sparkline_in_7d?.price
      return {
        id: c.id,
        symbol,
        name: c.name,
        image: c.image || null,
        price,
        change1h: c.price_change_percentage_1h_in_currency ?? 0,
        change24h: c.price_change_percentage_24h_in_currency ?? c.price_change_percentage_24h ?? 0,
        change7d,
        marketCap: c.market_cap ?? 0,
        volume24h: c.total_volume ?? 0,
        rank: c.market_cap_rank ?? i + 1,
        color: coinColor(symbol),
        sparkline: rawSpark?.length ? downsample(rawSpark, 56) : makeSparkline(price, change7d, symbol),
      }
    })
    .sort((a, b) => a.rank - b.rank)
}

/**
 * Try to load live data from CoinGecko + Alternative.me.
 * Returns null when the core price feed is unavailable.
 */
export async function fetchLiveData() {
  let [marketsRes, globalRes, fngRes] = await fetchBundle(PROXY_URLS)
  if (marketsRes.status !== 'fulfilled' || !Array.isArray(marketsRes.value) || marketsRes.value.length === 0) {
    ;[marketsRes, globalRes, fngRes] = await fetchBundle(DIRECT_URLS)
  }

  if (marketsRes.status !== 'fulfilled' || !Array.isArray(marketsRes.value) || marketsRes.value.length === 0) {
    return null
  }

  const coins = mapCoins(marketsRes.value)

  let global = null
  if (globalRes.status === 'fulfilled' && globalRes.value?.data) {
    const d = globalRes.value.data
    global = {
      totalMcap: d.total_market_cap?.usd ?? null,
      totalVolume: d.total_volume?.usd ?? null,
      btcDominance: d.market_cap_percentage?.btc ?? null,
      ethDominance: d.market_cap_percentage?.eth ?? null,
      mcapChange24h: d.market_cap_change_percentage_24h_usd ?? null,
    }
  }

  let fearGreed = null
  if (fngRes.status === 'fulfilled' && Array.isArray(fngRes.value?.data)) {
    const arr = fngRes.value.data
      .map((d) => ({ value: Number(d.value), timestamp: Number(d.timestamp) * 1000 }))
      .filter((d) => Number.isFinite(d.value))
      .sort((a, b) => a.timestamp - b.timestamp)
    if (arr.length) fearGreed = arr
  }

  return { coins, global, fearGreed }
}

/** Instant sample payload so the page never renders empty. */
export function buildFallbackData() {
  return {
    coins: buildFallbackCoins(),
    global: null,
    fearGreed: buildFallbackFearGreed(),
  }
}

/**
 * Live macro levels, news, hacks, calendar and Hacker News from our own /api routes
 * (Worker in production, Vite middleware in dev). Returns null pieces when a route
 * is not reachable.
 */
export async function fetchExtras() {
  const [macroRes, newsRes, calendarRes, hacksRes, hnRes, highlightsRes] = await Promise.allSettled([
    getJson('/api/macro'),
    getJson('/api/news'),
    getJson('/api/calendar'),
    getJson('/api/hacks'),
    getJson('/api/hn'),
    getJson('/api/highlights'),
  ])
  const okItems = (r) => r.status === 'fulfilled' && Array.isArray(r.value?.items) && r.value.items.length > 0
  const macroOk = okItems(macroRes)
  const newsOk = okItems(newsRes)
  const hnOk = okItems(hnRes)
  const highlightsOk = okItems(highlightsRes)
  const hacksOk = hacksRes.status === 'fulfilled' && Array.isArray(hacksRes.value?.items) && hacksRes.value.items.length > 0
  const calendarOk =
    calendarRes.status === 'fulfilled' &&
    (Array.isArray(calendarRes.value?.events) || calendarRes.value?.halving) &&
    (calendarRes.value?.events?.length > 0 || !!calendarRes.value?.halving)

  const extras = {
    macro: macroOk ? macroRes.value.items : null,
    macroProvider: macroOk ? macroRes.value.provider || 'Yahoo Finance' : null,
    news: newsOk ? newsRes.value.items : null,
    newsProvider: newsOk ? newsRes.value.provider || 'RSS' : null,
    calendar: calendarOk ? calendarRes.value : null,
    hacks: hacksOk ? hacksRes.value : null,
    hn: hnOk ? hnRes.value.items : null,
    highlights: highlightsOk ? highlightsRes.value : null,
  }
  if (!macroOk && !newsOk && !hacksOk && !calendarOk && !hnOk && !highlightsOk) return null
  return extras
}
