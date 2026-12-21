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
  { name: 'Cointelegraph', url: 'https://cointelegraph.com/rss', category: 'crypto' },
  { name: 'Decrypt', url: 'https://decrypt.co/feed', category: 'crypto' },
  { name: 'TechCrunch', url: 'https://techcrunch.com/feed/', category: 'ai' },
  { name: 'The Verge', url: 'https://www.theverge.com/rss/index.xml', category: 'ai' },
  { name: 'The Hacker News', url: 'https://feeds.feedburner.com/TheHackersNews', category: 'security' },
  { name: 'BleepingComputer', url: 'https://www.bleepingcomputer.com/feed/', category: 'security' },
  { name: 'SecurityWeek', url: 'https://www.securityweek.com/feed/', category: 'security' },
  { name: 'CNBC', url: 'https://www.cnbc.com/id/100003114/device/rss/rss.html', category: 'markets' },
  { name: 'MarketWatch', url: 'https://feeds.content.dowjones.io/public/rss/mw_topstories', category: 'markets' },
  { name: 'Federal Reserve', url: 'https://www.federalreserve.gov/feeds/press_all.xml', category: 'macro' },
  { name: 'BBC Business', url: 'https://feeds.bbci.co.uk/news/business/rss.xml', category: 'macro' },
  { name: 'Finextra', url: 'https://www.finextra.com/rss/headlines.aspx', category: 'banking' },
  { name: 'BBC World', url: 'https://feeds.bbci.co.uk/news/world/rss.xml', category: 'world' },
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

/** Pull a story picture out of a raw RSS/Atom block (media, enclosure or first <img>). */
function extractImage(block) {
  const attr = (tag, name) => {
    const re = new RegExp(`<${tag}\\b[^>]*?\\b${name}=["']([^"']+)["'][^>]*>`, 'gi')
    return [...block.matchAll(re)].map((m) => ({ tag: m[0], url: m[1] }))
  }
  const cands = []
  for (const c of attr('media:content', 'url')) {
    if (!/medium=["']video|type=["']video/i.test(c.tag)) cands.push(c.url)
  }
  for (const c of attr('media:thumbnail', 'url')) cands.push(c.url)
  for (const c of attr('enclosure', 'url')) if (/type=["']image|\.(jpe?g|png|webp|gif)(\?|$)/i.test(c.tag)) cands.push(c.url)
  const html = block.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1').replace(/&lt;/g, '<').replace(/&gt;/g, '>').replace(/&quot;/g, '"')
  for (const m of html.matchAll(/<img[^>]+src=["']([^"']+)["']/gi)) cands.push(m[1])
  for (const raw of cands) {
    const url = raw.replace(/&amp;/g, '&').trim()
    if (/^https?:\/\//i.test(url) && !/(pixel|tracker|feedburner\.com\/~|1x1|\/ads?\/|emoji)/i.test(url)) return url
  }
  return null
}

function parseFeed(xml, source, category) {
  const out = []
  const blocks = xml.match(/<(item|entry)[\s>][\s\S]*?<\/\1>/gi) || []
  for (const block of blocks) {
    const pick = (tag) => {
      const m = block.match(new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)<\\/${tag}>`, 'i'))
      return m ? decodeText(m[1]) : ''
    }
    const title = pick('title')
    let link = pick('link') || pick('guid')
    if (!link) {
      const m = block.match(/<link[^>]*href="([^"]+)"/i)
      if (m) link = decodeText(m[1])
    }
    link = String(link).split('?')[0]
    const publishedAt = Date.parse(pick('pubDate') || pick('published') || pick('updated') || pick('dc:date'))
    if (!title || !Number.isFinite(publishedAt)) continue
    out.push({ title, link, publishedAt, source, category, image: extractImage(block) })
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

// Keyword sentiment for headlines. Plurals and common market phrases are included
// ("slides below $45K", "holds above $45K", "down 64%", "record low", "thefts").
// Bare "record" is not bullish ("record $10B thefts") and bare "above"/"below" are
// only counted in market phrases so ordinary sentences do not flip a story.
const BULLISH = new RegExp(
  [
    '\\b(?:surges?|surged|soars?|soared|rally|rallies|rallied|jumps?|jumped|gains?|gained|climbs?|climbed|rises?|risen|rising|rose|rebounds?|rebounded|bounces?|bounced|breakout|bullish|approves?|approved|approval|inflows?|reclaims?|reclaimed|boosts?|boosted|wins?|winning|grants?|granted|secures?|secured|licen[cs]e[ds]?|passes?|passed|optimis\\w*)\\b',
    '\\b(?:holds?|trading|trades|stays?)\\s+above\\b',
    '\\b(?:hits?|hitting|reaches?|reached)\\s+(?:a\\s+)?(?:new\\s+)?(?:high|record)\\b',
    '\\brecord[- ](?:high|run|inflows?|volume|surge|gains?)\\b',
    '\\ball[- ]time high\\b',
    '\\bup\\s+\\d+(?:\\.\\d+)?%',
  ].join('|'),
  'gi',
)
const BEARISH = new RegExp(
  [
    '\\b(?:crashes?|crashed|plunges?|plunged|drops?|dropped|falls?|falling|fallen|fell|slumps?|slumped|slides?|sliding|slid|slips?|slipped|sinks?|sinking|sank|tumbles?|tumbled|hacks?|hacked|hacking|exploits?|exploited|breaches?|breached|thefts?|stolen|steals?|stealing|drains?|drained|dips?|dipped|lawsuits?|sues?|sued|suing|bans?|banned|banning|bearish|outflows?|loss(?:es)?|liquidat\\w*|fears?|warns?|warning|fines?|fined|penalt(?:y|ies)|scams?|scammed|fraud\\w*|restricts?|restricted|sanctions?|sanctioned|delists?|delisted|bankrupt\\w*|collapses?|collapsed|sell-?off|halts?|halted|suspends?|suspended|attacks?|attacked|vulnerab\\w*|panic\\w*)\\b',
    '\\b(?:slips?|falls?|drops?|slides?|sinks?|trades?|trading)\\s+below\\b',
    '\\bbelow\\s+\\$',
    '\\brecord[- ]low\\b',
    '\\bdown\\s+\\d+(?:\\.\\d+)?%',
  ].join('|'),
  'gi',
)

const AI_TAGS = [
  ['AI', /\b(ai|artificial intelligence|openai|anthropic|claude|chatgpt|gpt|llm|gemini|copilot|agentic|agents?)\b/i],
  ['CHIPS', /\b(nvidia|chip|chips|semiconductor|tsmc|amd|gpu|data centers?)\b/i],
  ['BIG TECH', /\b(apple|google|microsoft|meta|amazon|tesla|alphabet)\b/i],
]

const SECURITY_TAGS = [
  ['SECURITY', /\b(security|cyber|hack\w*|breach\w*|vulnerab\w*|malware|ransomware|exploit\w*|phishing|zero-day)\b/i],
  ['CVE', /\bcve-\d{4}-\d+|zero-day|vulnerab\w*|patched?\b/i],
  ['EXPLOIT', /\b(hack\w*|breach\w*|exploit\w*|stolen|theft|scam\w*|phishing)\b/i],
]

function matchTags(title, category) {
  const tags = COIN_KEYWORDS.filter(([, re]) => re.test(title)).map(([tag]) => tag)
  const extra = category === 'ai' ? AI_TAGS : category === 'security' ? SECURITY_TAGS : []
  for (const [tag, re] of extra) {
    if (re.test(title) && !tags.includes(tag)) tags.push(tag)
  }
  const fallbackTag = { ai: 'TECH', security: 'SECURITY', markets: 'MARKETS', macro: 'MACRO', banking: 'BANKS', world: 'WORLD' }
  if (!tags.length) tags.push(fallbackTag[category] || 'CRYPTO')
  return tags.slice(0, 3)
}

function scoreSentiment(title) {
  const up = (title.match(BULLISH) || []).length
  const down = (title.match(BEARISH) || []).length
  if (up > down) return 'long'
  if (down > up) return 'short'
  return 'neutral'
}

const OG_CACHE = new Map()

/** Some feeds ship no picture. Read the article's og:image so every story still gets one. */
async function fetchOgImage(link) {
  if (OG_CACHE.has(link)) return OG_CACHE.get(link)
  let img = null
  try {
    const html = await fetchText(link, 4500, { 'user-agent': CAL_UA, accept: 'text/html' })
    const head = html.slice(0, 120000)
    const m =
      head.match(/<meta[^>]+(?:property|name)=["'](?:og:image|twitter:image)["'][^>]*content=["']([^"']+)["']/i) ||
      head.match(/<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image|twitter:image)["']/i)
    if (m) img = m[1].replace(/&amp;/g, '&').trim()
    if (img && !/^https?:\/\//i.test(img)) img = null
  } catch {
    /* leave without a picture */
  }
  if (OG_CACHE.size > 600) OG_CACHE.clear()
  OG_CACHE.set(link, img)
  return img
}

async function addMissingImages(items) {
  const missing = items.filter((n) => !n.image && n.link)
  const fresh = []
  for (const n of missing) {
    if (OG_CACHE.has(n.link)) n.image = OG_CACHE.get(n.link)
    else fresh.push(n)
  }
  // At most 30 new page fetches per request keeps us inside the Worker subrequest limit; the cache fills the rest on later calls.
  await Promise.allSettled(
    fresh.slice(0, 30).map(async (n) => {
      n.image = await fetchOgImage(n.link)
    }),
  )
}

async function collectNews(withImages = true) {
  const settled = await Promise.allSettled(FEEDS.map((f) => fetchText(f.url)))
  const raw = []
  settled.forEach((r, i) => {
    if (r.status === 'fulfilled') raw.push(...parseFeed(r.value, FEEDS[i].name, FEEDS[i].category))
  })
  const seen = new Set()
  const list = raw
    .filter((n) => Number.isFinite(n.publishedAt))
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .filter((n) => {
      const key = n.title.toLowerCase().replace(/\s+/g, ' ')
      if (seen.has(key)) return false
      seen.add(key)
      return true
    })
  if (withImages) await addMissingImages(list.slice(0, 160))
  return list
}

const NEWS_PROVIDER =
  'Cointelegraph, Decrypt, TechCrunch, The Verge, The Hacker News, BleepingComputer, SecurityWeek, CNBC, MarketWatch, Federal Reserve, BBC and Finextra'

const HIGH_IMPACT_RE =
  /\b(sec|etf|fed|fomc|cpi|inflation|rate cut|rate hike|interest rates?|tariffs?|ban|banned|hack|hacked|exploit|stolen|lawsuit|sues|approval|approves|record|crash|plunge|surge|soar|liquidat\w*|bankrupt\w*|breach|zero-day|ransomware|recession|default|war|sanctions?)\b/i

function coinAssets(title) {
  return COIN_KEYWORDS.filter(([, re]) => re.test(title)).map(([tag]) => tag)
}

async function produceNews() {
  const raw = await collectNews()
  if (!raw.length) return json({ error: 'news feed unavailable' }, 502)
  const items = raw.slice(0, 160).map((n, i) => ({
    id: `${n.source}-${n.publishedAt}-${i}`,
    ...n,
    assets: coinAssets(n.title),
    impact: HIGH_IMPACT_RE.test(n.title),
    tags: matchTags(n.title, n.category),
    sentiment: scoreSentiment(n.title),
  }))
  return json({ source: 'live', provider: NEWS_PROVIDER, updatedAt: Date.now(), items }, 200, 120)
}

// Coin-specific slice of the same wire for the Trading System news signal. It keeps
// every BTC / ETH / SOL / XRP headline from the full collect (not only the newest 160
// overall) and skips the og:image lookups, so the signal has more to work with.
const SIGNAL_COINS = ['BTC', 'ETH', 'SOL', 'XRP']

async function produceCoinNews() {
  const raw = await collectNews(false)
  if (!raw.length) return json({ error: 'news feed unavailable' }, 502)
  const items = raw
    .map((n) => ({ ...n, assets: coinAssets(n.title) }))
    .filter((n) => n.assets.some((a) => SIGNAL_COINS.includes(a)))
    .sort((a, b) => b.publishedAt - a.publishedAt)
    .slice(0, 150)
    .map((n, i) => ({
      id: `${n.source}-${n.publishedAt}-${i}`,
      ...n,
      impact: HIGH_IMPACT_RE.test(n.title),
      tags: matchTags(n.title, n.category),
      sentiment: scoreSentiment(n.title),
    }))
  if (!items.length) return json({ error: 'no coin news' }, 502)
  return json({ source: 'live', provider: NEWS_PROVIDER, updatedAt: Date.now(), items }, 200, 120)
}

const STOPWORDS = new Set(
  'with from that this will have into after over amid says said more than about their they what when where which your you for and the are was were has been its his her not but can could would should new may out now how why who all one two top big just like get gets set sets first next here ahead report reports live update updates today week year years market markets crypto cryptocurrency bitcoin price prices against between while under still back down off own per via inc corp after before over also into more most some such only other others about there these those being made make makes made'.split(
    ' ',
  ),
)

function storyTokens(title) {
  const out = new Set()
  for (const w of String(title || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)) {
    if (w.length >= 4 && !STOPWORDS.has(w)) out.add(w)
  }
  return out
}

async function produceHighlights() {
  const raw = await collectNews()
  if (!raw.length) return json({ error: 'news feed unavailable' }, 502)
  const cutoff = Date.now() - 7 * 86400000
  const week = raw.filter((n) => n.publishedAt >= cutoff)

  const clusters = []
  for (const item of week) {
    const toks = storyTokens(item.title)
    let best = null
    let bestScore = 0
    for (const c of clusters) {
      if (c.category !== item.category) continue
      let overlap = 0
      for (const t of toks) if (c.tokens.has(t)) overlap++
      const score = overlap / Math.max(1, Math.min(toks.size, c.tokens.size))
      if (overlap >= 2 && score >= 0.25 && score > bestScore) {
        best = c
        bestScore = score
      }
    }
    if (best) {
      best.items.push(item)
      for (const t of toks) best.tokens.add(t)
    } else {
      clusters.push({ category: item.category, tokens: new Set(toks), items: [item] })
    }
  }

  const ranked = clusters
    .map((c) => {
      const sorted = [...c.items].sort((a, b) => b.publishedAt - a.publishedAt)
      const lead = sorted[0]
      return {
        id: `hl-${lead.source}-${lead.publishedAt}`,
        ...lead,
        image: lead.image || sorted.find((i) => i.image)?.image || null,
        tags: matchTags(lead.title, lead.category),
        sentiment: scoreSentiment(lead.title),
        coverage: c.items.length,
        sources: [...new Set(c.items.map((i) => i.source))],
        related: sorted.slice(1, 5).map((i) => ({ title: i.title, link: i.link, source: i.source, publishedAt: i.publishedAt })),
      }
    })
    .sort((a, b) => b.coverage - a.coverage || b.publishedAt - a.publishedAt)

  return json(
    {
      source: 'live',
      provider: 'public RSS feeds',
      updatedAt: Date.now(),
      windowDays: 7,
      scanned: week.length,
      items: ranked.slice(0, 12),
    },
    200,
    120,
  )
}

/* ------------------------- Hacks, calendar, HN ------------------------- */

const LLAMA_HACKS_URL = 'https://api.llama.fi/hacks'

async function produceHacks() {
  const rows = JSON.parse(await fetchText(LLAMA_HACKS_URL, 12000))
  if (!Array.isArray(rows)) throw new Error('hacks feed unavailable')
  const now = Date.now()
  const mapped = rows
    .filter((r) => Number.isFinite(r?.date))
    .map((r) => ({
      id: `${r.name}-${r.date}-${r.amount || 0}`,
      date: r.date * 1000,
      name: r.name || 'Unknown',
      technique: r.technique || r.classification || 'Unknown',
      classification: r.classification || 'Unknown',
      amount: Number(r.amount) || 0,
      chain: Array.isArray(r.chain) ? r.chain.slice(0, 2).join(', ') : '',
      targetType: r.targetType || '',
    }))
    .filter((r) => r.date <= now + 86400000)
    .sort((a, b) => b.date - a.date)
  const last30 = mapped.filter((r) => now - r.date <= 30 * 86400000)
  const items = mapped.filter((r) => now - r.date <= 45 * 86400000).slice(0, 24)
  if (!mapped.length) throw new Error('hacks feed unavailable')
  return json(
    {
      source: 'live',
      provider: 'DeFiLlama',
      updatedAt: now,
      total30d: last30.reduce((a, r) => a + r.amount, 0),
      count30d: last30.length,
      items,
    },
    200,
    600,
  )
}

const FF_CAL_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.json'
const FF_CAL_XML_URL = 'https://nfs.faireconomy.media/ff_calendar_thisweek.xml'
const HEIGHT_URLS = [
  'https://mempool.space/api/blocks/tip/height',
  'https://blockchain.info/q/getblockcount',
  'https://blockstream.info/api/blocks/tip/height',
]
const NEXT_HALVING_HEIGHT = 1050000
const CAL_UA = 'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/126.0 Safari/537.36'

function cleanEvent(e) {
  return {
    title: String(e.title || '').trim(),
    country: String(e.country || '').trim(),
    date: Number(e.date),
    impact: e.impact || 'Low',
    forecast: e.forecast == null ? '' : String(e.forecast),
    previous: e.previous == null ? '' : String(e.previous),
    actual: e.actual == null ? '' : String(e.actual),
  }
}

/** Fallback parser for the XML weekly feed. Times are US Eastern. */
function parseFfXml(xml) {
  const out = []
  for (const block of xml.match(/<event>[\s\S]*?<\/event>/gi) || []) {
    const pick = (tag) => {
      const m = block.match(new RegExp(`<${tag}>([\\s\\S]*?)<\\/${tag}>`, 'i'))
      return m ? decodeText(m[1]) : ''
    }
    const dateStr = pick('date')
    const timeStr = pick('time')
    const naive = Date.parse(`${dateStr} ${timeStr} GMT`)
    if (!pick('title') || !Number.isFinite(naive)) continue
    let offsetMin = -300
    try {
      const tz = new Intl.DateTimeFormat('en-US', { timeZone: 'America/New_York', timeZoneName: 'shortOffset' }).formatToParts(new Date(naive)).find((p) => p.type === 'timeZoneName')?.value
      const m = /GMT([+-]\d+)(?::(\d+))?/.exec(tz || '')
      if (m) offsetMin = Number(m[1]) * 60 + (Number(m[1]) < 0 ? -1 : 1) * Number(m[2] || 0)
    } catch {
      /* keep ET default */
    }
    out.push(
      cleanEvent({
        title: pick('title'),
        country: pick('country'),
        date: naive - offsetMin * 60000,
        impact: pick('impact'),
        forecast: pick('forecast'),
        previous: pick('previous'),
        actual: pick('actual'),
      }),
    )
  }
  return out.filter((e) => Number.isFinite(e.date) && e.title).sort((a, b) => a.date - b.date)
}

const TV_CAL_URL = 'https://economic-calendar.tradingview.com/events'
const TV_HIGH_RE =
  /\b(cpi|inflation|interest rate|rate decision|nonfarm|payrolls|gdp|unemployment rate|ppi|retail sales|fomc|fed chair|ecb|boe|boj|rate statement|monetary policy|consumer confidence|ism|pmi|durable goods|jobless claims)\b/i
const TV_MEDIUM_RE =
  /\b(confidence|sentiment|trade balance|industrial production|housing|home sales|construction|manufacturing|services|employment change|wage|earnings|exports|imports|current account|budget|debt|business activity)\b/i

const TV_NOISE_RE = /\b(auction|bid-to-cover|allotted|usda|export inspections|stock change|rig count|chain store)\b/i

function tvValue(raw, unit) {
  if (raw == null || raw === '') return ''
  if (typeof raw === 'number') return `${raw}${unit || ''}`
  return String(raw)
}

/** Fallback source: TradingView's public economic calendar endpoint. */
async function fetchTvEvents() {
  const from = new Date(Date.now() - 86400000).toISOString()
  const to = new Date(Date.now() + 7 * 86400000).toISOString()
  const url = `${TV_CAL_URL}?from=${encodeURIComponent(from)}&to=${encodeURIComponent(to)}&countries=US,EU,GB,JP,CA,AU,CH,NZ,CN`
  const data = JSON.parse(
    await fetchText(url, 10000, {
      'user-agent': CAL_UA,
      origin: 'https://www.tradingview.com',
      referer: 'https://www.tradingview.com/',
    }),
  )
  const rows = Array.isArray(data?.result) ? data.result : []
  return rows
    .filter((r) => r?.title && !TV_NOISE_RE.test(r.title))
    .map((r) => {
      const impact = TV_HIGH_RE.test(r.title || '')
        ? 'High'
        : r.importance >= 1 || TV_MEDIUM_RE.test(r.title || '')
          ? 'Medium'
          : 'Low'
      return cleanEvent({
        title: r.title,
        country: r.country || r.currency,
        date: Date.parse(r.date),
        impact,
        forecast: tvValue(r.forecastRaw ?? r.forecast, r.unit),
        previous: tvValue(r.previousRaw ?? r.previous, r.unit),
        actual: tvValue(r.actualRaw ?? r.actual, r.unit),
      })
    })
    .filter((e) => Number.isFinite(e.date) && e.title)
    .sort((a, b) => a.date - b.date)
}

async function fetchCalendarEvents() {
  const headers = { 'user-agent': CAL_UA, accept: '*/*' }
  try {
    const rows = JSON.parse(await fetchText(FF_CAL_URL, 9000, headers))
    if (Array.isArray(rows) && rows.length) {
      const events = rows
        .map((r) => cleanEvent({ ...r, date: Date.parse(r.date) }))
        .filter((e) => Number.isFinite(e.date) && e.title)
        .sort((a, b) => a.date - b.date)
      if (events.length) return { events, provider: 'ForexFactory' }
    }
  } catch {
    /* try the XML feed next */
  }
  try {
    const events = parseFfXml(await fetchText(FF_CAL_XML_URL, 9000, headers))
    if (events.length) return { events, provider: 'ForexFactory' }
  } catch {
    /* try TradingView next */
  }
  try {
    const events = await fetchTvEvents()
    if (events.length) return { events, provider: 'TradingView' }
  } catch {
    /* calendar stays empty; halving still works */
  }
  return { events: [], provider: null }
}

async function fetchBlockHeight() {
  for (const url of HEIGHT_URLS) {
    try {
      const res = await fetchText(url, 6000)
      const height = parseInt(String(res).trim(), 10)
      if (Number.isFinite(height) && height > 0 && height < NEXT_HALVING_HEIGHT) return height
    } catch {
      /* try the next block explorer */
    }
  }
  return null
}

async function produceCalendar() {
  const [calRes, height] = await Promise.all([fetchCalendarEvents(), fetchBlockHeight()])
  const events = calRes?.events || []
  const provider = calRes?.provider || null

  let halving = null
  if (height) {
    const blocksLeft = NEXT_HALVING_HEIGHT - height
    halving = { height, targetHeight: NEXT_HALVING_HEIGHT, blocksLeft, eta: Date.now() + blocksLeft * 10 * 60000 }
  }

  // A 502 lets the edge serve the last good copy instead of caching a partial payload.
  if (!halving) return json({ error: 'calendar unavailable' }, 502)
  return json(
    {
      source: 'live',
      provider: provider ? `${provider} · mempool.space` : 'mempool.space',
      updatedAt: Date.now(),
      events,
      halving,
    },
    200,
    300,
  )
}

const HN_URL = 'https://hn.algolia.com/api/v1/search?tags=front_page&hitsPerPage=15'

async function produceHn() {
  const data = JSON.parse(await fetchText(HN_URL, 8000))
  const hits = Array.isArray(data?.hits) ? data.hits : []
  if (!hits.length) throw new Error('hn feed unavailable')
  const items = hits.map((h) => ({
    id: String(h.objectID),
    title: h.title || '(untitled)',
    url: h.url || `https://news.ycombinator.com/item?id=${h.objectID}`,
    points: h.points || 0,
    comments: h.num_comments || 0,
    source: 'Hacker News',
    publishedAt: h.created_at_i ? h.created_at_i * 1000 : Date.now(),
  }))
  return json({ source: 'live', provider: 'Hacker News', updatedAt: Date.now(), items }, 200, 180)
}

/* --------------------------- MEXC futures meta --------------------------- */

// Public, read-only MEXC contract REST data the browser cannot fetch itself (no CORS):
// next funding time + interval, and contract size (to turn contracts into coins).
const MEXC_CONTRACT = 'https://contract.mexc.com/api/v1/contract'
const FUTURES_COINS = ['BTC', 'ETH', 'SOL', 'XRP']

async function produceMexcFutures() {
  const detailRaw = await fetchText(`${MEXC_CONTRACT}/detail`, 9000)
  const detail = JSON.parse(detailRaw)
  if (!detail?.success || !Array.isArray(detail.data)) throw new Error('bad MEXC detail payload')
  const out = {}
  await Promise.all(
    FUTURES_COINS.map(async (coin) => {
      const symbol = `${coin}_USDT`
      const d = detail.data.find((x) => x.symbol === symbol)
      const fr = JSON.parse(await fetchText(`${MEXC_CONTRACT}/funding_rate/${symbol}`, 9000))
      if (!d || !fr?.success || !fr.data) return
      out[coin] = {
        symbol,
        contractSize: Number(d.contractSize),
        fundingRate: Number(fr.data.fundingRate),
        collectCycle: Number(fr.data.collectCycle),
        nextSettleTime: Number(fr.data.nextSettleTime),
        maxFundingRate: Number(fr.data.maxFundingRate),
        minFundingRate: Number(fr.data.minFundingRate),
      }
    }),
  )
  if (!Object.keys(out).length) throw new Error('no MEXC futures data')
  return json({ exchange: 'MEXC', updatedAt: Date.now(), coins: out })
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
  const cacheKey = new Request(`https://cryptopulse-bisaya.internal/${key}?v=8`, { method: 'GET' })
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
    if (pathname === '/api/news/coins') return await cachedJson('news-coins', 120, produceCoinNews, ctx, 3600)
    if (pathname === '/api/highlights') return await cachedJson('highlights', 120, produceHighlights, ctx, 3600)
    if (pathname === '/api/hacks') return await cachedJson('hacks', 600, produceHacks, ctx, 86400)
    if (pathname === '/api/calendar') return await cachedJson('calendar', 300, produceCalendar, ctx, 604800)
    if (pathname === '/api/hn') return await cachedJson('hn', 180, produceHn, ctx, 3600)
    if (pathname === '/api/futures/mexc') return await cachedJson('futures-mexc', 30, produceMexcFutures, ctx, 600)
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
