/**
 * Cloudflare Worker for CryptoPulse Bisaya.
 *
 * - Serves the built SPA from env.ASSETS.
 * - GET /api/macro  -> index, dollar, yield, gold and oil levels from Yahoo Finance.
 * - GET /api/news   -> latest crypto headlines from Cointelegraph and Decrypt RSS.
 *
 * Both API routes are cached at the edge so every visitor shares one upstream fetch.
 */

const UA = 'Mozilla/5.0 (compatible; CryptoPulseBisaya/1.0)'

function json(data, status = 200, cacheSeconds = 0) {
  return new Response(JSON.stringify(data), {
    status,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': cacheSeconds > 0 ? `public, max-age=${cacheSeconds}` : 'no-store',
    },
  })
}

async function fetchText(url, timeoutMs = 8000, extraHeaders = {}) {
  const ctrl = new AbortController()
  const timer = setTimeout(() => ctrl.abort(), timeoutMs)
  try {
    const res = await fetch(url, {
      signal: ctrl.signal,
      headers: { 'user-agent': UA, accept: '*/*', ...extraHeaders },
    })
    if (!res.ok) throw new Error(`HTTP ${res.status}`)
    return await res.text()
  } finally {
    clearTimeout(timer)
  }
}

/* ------------------------------ Markets ------------------------------ */

const COINGECKO = 'https://api.coingecko.com/api/v3'
const MARKETS_URL =
  `${COINGECKO}/coins/markets?vs_currency=usd&order=market_cap_desc&per_page=100&page=1&sparkline=true&price_change_percentage=1h%2C24h%2C7d`
const GLOBAL_URL = `${COINGECKO}/global`
const FNG_URL = 'https://api.alternative.me/fng/?limit=31&format=json'

const COINLORE_TICKERS_URL = 'https://api.coinlore.net/api/tickers/?start=0&limit=100'
const COINLORE_GLOBAL_URL = 'https://api.coinlore.net/api/global/'

function num(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : null
}

/**
 * CoinGecko is the primary market source. A free Demo API key can be added as the
 * COINGECKO_API_KEY secret to raise its limits from Cloudflare. When CoinGecko is
 * rate-limited (HTTP 429) we fall back to CoinLore, reshaped to the same fields.
 */
async function produceMarkets(env) {
  try {
    const headers = env?.COINGECKO_API_KEY ? { 'x-cg-demo-api-key': env.COINGECKO_API_KEY } : {}
    const data = JSON.parse(await fetchText(MARKETS_URL, 9000, headers))
    if (Array.isArray(data) && data.length > 0) return json(data)
  } catch {
    /* fall through to CoinLore */
  }

  const raw = await fetchText(COINLORE_TICKERS_URL, 9000)
  const rows = JSON.parse(raw)?.data
  if (!Array.isArray(rows) || rows.length === 0) throw new Error('markets unavailable')
  const coins = rows
    .map((r, i) => ({
      id: r.nameid || String(r.id),
      symbol: String(r.symbol || '').toLowerCase(),
      name: r.name,
      current_price: num(r.price_usd),
      price_change_percentage_1h_in_currency: num(r.percent_change_1h) ?? 0,
      price_change_percentage_24h_in_currency: num(r.percent_change_24h) ?? 0,
      price_change_percentage_24h: num(r.percent_change_24h) ?? 0,
      price_change_percentage_7d_in_currency: num(r.percent_change_7d) ?? 0,
      market_cap: num(r.market_cap_usd) ?? 0,
      total_volume: num(r.volume24) ?? 0,
      market_cap_rank: num(r.rank) ?? i + 1,
      sparkline_in_7d: null,
    }))
    .filter((c) => c.current_price != null && c.current_price > 0)
    .sort((a, b) => a.market_cap_rank - b.market_cap_rank)
  if (coins.length === 0) throw new Error('markets unavailable')
  return json(coins)
}

async function produceGlobal(env) {
  try {
    const headers = env?.COINGECKO_API_KEY ? { 'x-cg-demo-api-key': env.COINGECKO_API_KEY } : {}
    const data = JSON.parse(await fetchText(GLOBAL_URL, 9000, headers))
    if (data?.data) return json(data)
  } catch {
    /* fall through to CoinLore */
  }

  const raw = await fetchText(COINLORE_GLOBAL_URL, 9000)
  const g = JSON.parse(raw)?.[0]
  if (!g) throw new Error('global unavailable')
  return json({
    data: {
      total_market_cap: { usd: num(g.total_mcap) },
      total_volume: { usd: num(g.total_volume) },
      market_cap_percentage: { btc: num(g.btc_d), eth: num(g.eth_d) },
      market_cap_change_percentage_24h_usd: num(g.mcap_change),
    },
  })
}

async function produceFng() {
  const raw = await fetchText(FNG_URL, 9000)
  const data = JSON.parse(raw)
  if (!Array.isArray(data?.data)) throw new Error('bad fear & greed payload')
  return json(data)
}

/* ------------------------------- Macro ------------------------------- */

const MACRO_SYMBOLS = [
  { symbol: '^GSPC', label: 'S&P 500', format: 'index' },
  { symbol: '^IXIC', label: 'Nasdaq', format: 'index' },
  { symbol: 'DX-Y.NYB', label: 'DXY', format: 'decimal' },
  { symbol: '^TNX', label: 'US 10Y', format: 'yield' },
  { symbol: 'GC=F', label: 'Gold', format: 'usd' },
  { symbol: 'CL=F', label: 'Oil (WTI)', format: 'usd' },
]

const intFmt = new Intl.NumberFormat('en-US', { maximumFractionDigits: 0 })
const usd2Fmt = new Intl.NumberFormat('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })

function formatMacroValue(price, format) {
  if (format === 'yield') return `${price.toFixed(2)}%`
  if (format === 'decimal') return price.toFixed(2)
  if (format === 'usd') return `$${usd2Fmt.format(price)}`
  return intFmt.format(Math.round(price))
}

async function quoteMacro(entry) {
  const url = `https://query1.finance.yahoo.com/v8/finance/chart/${encodeURIComponent(entry.symbol)}?range=5d&interval=1d`
  const data = JSON.parse(await fetchText(url))
  const result = data?.chart?.result?.[0]
  const price = result?.meta?.regularMarketPrice
  if (!Number.isFinite(price)) throw new Error('no price')
  const closes = (result?.indicators?.quote?.[0]?.close || []).filter((v) => Number.isFinite(v))
  const first = closes.length ? closes[0] : result?.meta?.chartPreviousClose
  const change = Number.isFinite(first) && first > 0 ? ((price - first) / first) * 100 : 0
  return {
    label: entry.label,
    value: formatMacroValue(price, entry.format),
    change: Number(change.toFixed(2)),
  }
}

async function produceMacro() {
  const settled = await Promise.allSettled(MACRO_SYMBOLS.map(quoteMacro))
  const items = settled.filter((r) => r.status === 'fulfilled').map((r) => r.value)
  if (items.length < 4) return json({ error: 'macro feed unavailable' }, 502)
  return json({ source: 'live', provider: 'Yahoo Finance', updatedAt: Date.now(), items }, 200, 45)
}

/* ------------------------------- News ------------------------------- */

const FEEDS = [
  { name: 'Cointelegraph', url: 'https://cointelegraph.com/rss' },
  { name: 'Decrypt', url: 'https://decrypt.co/feed' },
]

const ENTITIES = { amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ' }

function safeChar(code) {
  return Number.isFinite(code) && code > 0 && code <= 0x10ffff ? String.fromCodePoint(code) : ''
}

function decodeText(input) {
  return String(input || '')
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&#x([0-9a-f]+);/gi, (_, hex) => safeChar(parseInt(hex, 16)))
    .replace(/&#(\d+);/g, (_, dec) => safeChar(Number(dec)))
    .replace(/&([a-z]+);/gi, (m, name) => ENTITIES[name.toLowerCase()] ?? m)
    .replace(/<[^>]*>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim()
}

function parseFeed(xml, source) {
  const out = []
  const blocks = xml.match(/<item[\s>][\s\S]*?<\/item>/gi) || []
  for (const block of blocks) {
    const pick = (tag) => {
      const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'))
      return m ? decodeText(m[1]) : ''
    }
    const title = pick('title')
    const link = (pick('link') || pick('guid')).split('?')[0]
    const publishedAt = Date.parse(pick('pubDate'))
    if (!title || !Number.isFinite(publishedAt)) continue
    out.push({ title, link, publishedAt, source })
  }
  return out
}

const COIN_KEYWORDS = [
  ['BTC', /\b(bitcoin|btc)\b/i],
  ['ETH', /\b(ethereum|ether|eth)\b/i],
  ['SOL', /\b(solana|sol)\b/i],
  ['XRP', /\b(xrp|ripple)\b/i],
  ['BNB', /\b(bnb|binance coin)\b/i],
  ['DOGE', /\b(dogecoin|doge)\b/i],
  ['ADA', /\b(cardano|ada)\b/i],
  ['LINK', /\b(chainlink|link)\b/i],
  ['AVAX', /\b(avalanche|avax)\b/i],
  ['XLM', /\b(stellar|xlm)\b/i],
  ['SUI', /\bsui\b/i],
  ['LTC', /\b(litecoin|ltc)\b/i],
  ['BCH', /\bbitcoin cash\b/i],
  ['DOT', /\bpolkadot\b/i],
  ['UNI', /\buniswap\b/i],
  ['NEAR', /\bnear protocol\b/i],
  ['AAVE', /\baave\b/i],
  ['PEPE', /\bpepe\b/i],
  ['SHIB', /\b(shiba inu|shib)\b/i],
  ['TRX', /\b(tron|trx)\b/i],
  ['TON', /\btoncoin\b/i],
  ['HBAR', /\b(hedera|hbar)\b/i],
  ['ARB', /\barbitrum\b/i],
  ['ZEC', /\b(zcash|zec)\b/i],
  ['XMR', /\b(monero|xmr)\b/i],
  ['HYPE', /\bhyperliquid\b/i],
  ['TAO', /\bbittensor\b/i],
  ['ONDO', /\bondo\b/i],
  ['FIL', /\bfilecoin\b/i],
  ['ALGO', /\balgorand\b/i],
  ['WLD', /\bworldcoin\b/i],
  ['USDT', /\b(tether|usdt)\b/i],
  ['USDC', /\busdc\b/i],
]

const BULLISH =
  /\b(surge|surges|surged|soar|soars|soared|rally|rallies|rallied|jump|jumps|jumped|gain|gains|gained|climb|climbs|climbed|rise|rises|risen|record|bullish|approve|approves|approval|inflow|inflows|breakout|rebound|rebounds|boost|boosts|wins|hits high)\b/gi
const BEARISH =
  /\b(crash|crashes|crashed|plunge|plunges|plunged|drop|drops|dropped|fall|falls|fell|slump|slumps|tumble|tumbles|tumbled|hack|hacked|exploit|exploited|lawsuit|sues|sued|ban|bans|banned|bearish|outflow|outflows|loss|losses|liquidat\w*|fear|fears|warning|fine|penalty|theft|stolen|sell-?off)\b/gi

function matchTags(title) {
  const tags = COIN_KEYWORDS.filter(([, re]) => re.test(title)).map(([tag]) => tag)
  return tags.length ? tags.slice(0, 3) : ['CRYPTO']
}

function scoreSentiment(title) {
  const up = (title.match(BULLISH) || []).length
  const down = (title.match(BEARISH) || []).length
  if (up > down) return 'long'
  if (down > up) return 'short'
  return 'neutral'
}

async function produceNews() {
  const settled = await Promise.allSettled(FEEDS.map((f) => fetchText(f.url)))
  let items = []
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') items.push(...parseFeed(r.value, FEEDS[i].name))
  })
  if (!items.length) return json({ error: 'news feed unavailable' }, 502)

  const seen = new Set()
  items = items
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .filter((n) => {
      const key = n.title.toLowerCase()
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
    .slice(0, 8)
    .map((n, i) => ({
      id: `${n.source}-${n.publishedAt}-${i}`,
      ...n,
      tags: matchTags(n.title),
      sentiment: scoreSentiment(n.title),
    }))

  return json({ source: 'live', provider: 'Cointelegraph & Decrypt', updatedAt: Date.now(), items }, 200, 120)
}

/* ------------------------------ Routing ------------------------------ */

async function getStore() {
  try {
    return typeof caches !== 'undefined' && caches?.default ? caches.default : null
  } catch {
    return null
  }
}

function jsonResponse(body, cacheSeconds, extraHeaders = {}) {
  return new Response(body, {
    status: 200,
    headers: {
      'content-type': 'application/json; charset=utf-8',
      'cache-control': `public, max-age=${cacheSeconds}`,
      ...extraHeaders,
    },
  })
}

/**
 * Edge-cached JSON proxy. Serves fresh data for ttlSeconds, then refetches.
 * If the upstream fails, serves the last good copy up to staleSeconds old.
 */
async function cachedJson(key, ttlSeconds, producer, ctx, staleSeconds = 0) {
  const store = await getStore()
  const cacheKey = new Request(`https://cryptopulse-bisaya.internal/${key}?v=2`, { method: 'GET' })
  let hit = null
  if (store) {
    try {
      hit = await store.match(cacheKey)
    } catch {
      hit = null
    }
  }
  const storedAt = hit ? Number(hit.headers.get('x-stored-at') || 0) : 0
  const now = Date.now()

  if (hit && storedAt && now - storedAt < ttlSeconds * 1000) {
    return jsonResponse(await hit.text(), Math.max(1, Math.ceil(ttlSeconds - (now - storedAt) / 1000)))
  }

  try {
    const res = await producer()
    if (!res.ok) throw new Error(`upstream ${res.status}`)
    const body = await res.text()
    if (store) {
      try {
        const toStore = new Response(body, {
          status: 200,
          headers: {
            'content-type': 'application/json; charset=utf-8',
            'cache-control': `public, max-age=${Math.max(ttlSeconds, staleSeconds, 1)}`,
            'x-stored-at': String(Date.now()),
          },
        })
        const put = store.put(cacheKey, toStore).catch(() => {})
        if (ctx?.waitUntil) ctx.waitUntil(put)
        else await put
      } catch {
        /* cache is optional */
      }
    }
    return jsonResponse(body, ttlSeconds)
  } catch (err) {
    if (hit && storedAt && now - storedAt < staleSeconds * 1000) {
      return jsonResponse(await hit.text(), 10, { 'x-data-stale': '1' })
    }
    return json({ error: String(err?.message || err) }, 502)
  }
}

export async function handleApi(request, ctx, env) {
  try {
    const { pathname } = new URL(request.url)
    if (request.method !== 'GET') return json({ error: 'method not allowed' }, 405)
    if (pathname === '/api/markets') return await cachedJson('markets', 45, () => produceMarkets(env), ctx, 900)
    if (pathname === '/api/global') return await cachedJson('global', 60, () => produceGlobal(env), ctx, 900)
    if (pathname === '/api/fng') return await cachedJson('fng', 600, produceFng, ctx, 86400)
    if (pathname === '/api/macro') return await cachedJson('macro', 45, produceMacro, ctx, 3600)
    if (pathname === '/api/news') return await cachedJson('news', 120, produceNews, ctx, 3600)
    return json({ error: 'not found' }, 404)
  } catch (err) {
    return json({ error: String(err?.message || err) }, 500)
  }
}

export default {
  async fetch(request, env, ctx) {
    const url = new URL(request.url)
    if (url.pathname.startsWith('/api/')) return handleApi(request, ctx, env)
    return env.ASSETS.fetch(request)
  },
}
