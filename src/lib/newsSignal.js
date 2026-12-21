/**
 * News signal engine for the Trading System page.
 *
 * Uses the same RSS news wire and keyword sentiment model as the rest of the
 * site (/api/news + /api/highlights): every headline is tagged with coins and
 * read as LONG, SHORT or NEUTRAL. This module turns that into a per-coin news
 * read and blends it into the Trading System signals.
 *
 * Accuracy guards:
 *  - only the last 5 days count, and a story loses half its weight every 36 h
 *  - near-duplicate headlines on the same coin are counted once
 *  - stories covered by several outlets (highlights coverage) weigh more
 *  - high-impact words (SEC, ETF, hack, ...) weigh a little more
 *  - a coin with few stories stays NEUTRAL instead of flipping the signal
 *  - the news share of the blended score grows with how clear the news read is
 *    (0% when the news is NEUTRAL, up to 25% when the read is strong)
 */

export const TRADE_SYMBOLS = ['BTC', 'ETH', 'SOL', 'XRP']

export const NEWS_RULES = {
  windowHours: 120,
  halfLifeHours: 36,
  neutralBand: 15,
  blendWeight: 0.25,
  fullWeightBias: 50,
  ruleBand: 20,
  squash: 2.2,
}

const NAME_RE = {
  BTC: /\b(bitcoin|btc)\b/i,
  ETH: /\b(ethereum|ether|eth)\b/i,
  SOL: /\b(solana|sol)\b/i,
  XRP: /\b(xrp|ripple)\b/i,
}

const TONE_COLOR = { green: '#34e89e', red: '#ff3b5c', amber: '#f5a524' }

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const signed = (v) => `${v > 0 ? '+' : ''}${v}`
const storyWord = (n) => (n === 1 ? 'story' : 'stories')

const STOPWORDS = new Set(
  'with from that this will have into after over amid says said more than about their they what when where which your you for and the are was were has been its his her not but can could would should new may out now how why who all one two top big just like get gets set sets first next here ahead report reports live update updates today week year years market markets crypto cryptocurrency price prices against between while under still back down off own per via inc corp before also more most some such only other others there these those being made make makes'.split(
    ' ',
  ),
)

function titleTokens(title) {
  const out = new Set()
  for (const w of String(title || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').split(/\s+/)) {
    if (w.length >= 4 && !STOPWORDS.has(w)) out.add(w)
  }
  return out
}

/** Do two headlines tell the same story? (token overlap, like highlights) */
function sameStory(a, b) {
  if (a.size < 2 || b.size < 2) return false
  let overlap = 0
  for (const t of a) if (b.has(t)) overlap++
  return overlap >= 2 && overlap / Math.min(a.size, b.size) >= 0.5
}

function itemMatches(item, symbol) {
  if (Array.isArray(item.assets) && item.assets.includes(symbol)) return true
  if (Array.isArray(item.tags) && item.tags.includes(symbol)) return true
  return NAME_RE[symbol]?.test(item.title || '') ?? false
}

/** Coverage count (how many outlets ran the story) from /api/highlights. */
function coverageMap(highlights) {
  const map = new Map()
  if (!Array.isArray(highlights)) return map
  for (const h of highlights) {
    const cov = Number(h?.coverage) || 1
    if (cov < 2) continue
    if (h.link) map.set(h.link, cov)
    for (const r of h.related || []) {
      if (r?.link) map.set(r.link, cov)
    }
  }
  return map
}

function readCoin(symbol, items, cover, now) {
  const { windowHours, halfLifeHours, neutralBand, squash } = NEWS_RULES
  const cutoff = now - windowHours * 3600 * 1000
  const freshCut = now - 12 * 3600 * 1000
  const matched = items
    .filter(
      (n) =>
        n &&
        Number.isFinite(n.publishedAt) &&
        n.publishedAt >= cutoff &&
        n.publishedAt <= now + 3600 * 1000 &&
        itemMatches(n, symbol),
    )
    .sort((a, b) => b.publishedAt - a.publishedAt)

  // Keep the newest headline of each story cluster, drop the rest.
  const kept = []
  const toksList = []
  let duplicates = 0
  for (const n of matched) {
    const toks = titleTokens(n.title)
    if (toksList.some((t) => sameStory(toks, t))) {
      duplicates++
      continue
    }
    kept.push(n)
    toksList.push(toks)
  }

  let weighted = 0
  let absWeight = 0
  let bull = 0
  let bear = 0
  let neutral = 0
  const drivers = []
  for (const n of kept) {
    const ageH = Math.max(0, (now - n.publishedAt) / 3600000)
    const recency = Math.pow(0.5, ageH / halfLifeHours)
    const coverage = cover.get(n.link) || 1
    const w = recency * (1 + 0.25 * Math.min(coverage - 1, 4)) * (n.impact ? 1.2 : 1)
    const s = n.sentiment === 'long' ? 1 : n.sentiment === 'short' ? -1 : 0
    absWeight += w
    weighted += w * s
    if (s > 0) bull++
    else if (s < 0) bear++
    else neutral++
    drivers.push({ n, w, s })
  }

  // A coin with only neutral stories has bias 0, but still reports its stories.
  const bias = kept.length ? Math.round(100 * Math.tanh(weighted / squash)) : 0
  const label = bias >= neutralBand ? 'BULLISH' : bias <= -neutralBand ? 'BEARISH' : 'NEUTRAL'
  return {
    symbol,
    available: kept.length > 0,
    bias,
    score: clamp(Math.round(50 + bias / 2), 0, 100),
    label,
    count: kept.length,
    recent: kept.filter((n) => n.publishedAt >= freshCut).length,
    bull,
    bear,
    neutral,
    weighted: +weighted.toFixed(3),
    absolute: +absWeight.toFixed(3),
    duplicates,
    lastAt: kept[0]?.publishedAt ?? null,
    // Drivers: biggest effect on the read first (direction * weight), then newest weight.
    top: drivers
      .slice()
      .sort((a, b) => Math.abs(b.w * b.s) - Math.abs(a.w * a.s) || b.w - a.w)
      .slice(0, 4)
      .map(({ n, w }) => ({
        id: n.id,
        title: n.title,
        link: n.link,
        source: n.source,
        publishedAt: n.publishedAt,
        sentiment: n.sentiment,
        impact: !!n.impact,
        coverage: cover.get(n.link) || 1,
        weight: +w.toFixed(3),
        share: absWeight > 0 ? Math.round((100 * w) / absWeight) : 0,
      })),
  }
}

/**
 * Build a news read for BTC, ETH, SOL and XRP from the live news wire.
 * items: /api/news items, highlights: /api/highlights items.
 */
export function buildNewsSignals(items, highlights, now = Date.now()) {
  if (!Array.isArray(items) || !items.length) {
    return { available: false, updatedAt: now, scanned: 0, matched: 0, symbols: {} }
  }
  const cover = coverageMap(highlights)
  const symbols = {}
  for (const s of TRADE_SYMBOLS) symbols[s] = readCoin(s, items, cover, now)
  // Count every headline that names at least one of the four trading coins.
  const cutoff = now - NEWS_RULES.windowHours * 3600 * 1000
  const matched = items.filter(
    (n) =>
      n &&
      Number.isFinite(n.publishedAt) &&
      n.publishedAt >= cutoff &&
      TRADE_SYMBOLS.some((s) => itemMatches(n, s)),
  ).length
  return { available: true, updatedAt: now, scanned: items.length, matched, symbols }
}

/** Score 0..100 -> tone used by the DESK chips and gauges. */
export function scoreTone(score) {
  return score >= 65 ? 'green' : score <= 35 ? 'red' : 'amber'
}

/**
 * Blend the live momentum ladder with the news read.
 * News score = 50 + bias / 2 (50 = neutral). The news weight is 0 when the read
 * is neutral and grows to 25% at |bias| >= 50. A coin with no news keeps its
 * pure momentum score.
 */
export function blendScores(scores, signals) {
  if (!Array.isArray(scores) || !scores.length) return scores
  const { blendWeight, fullWeightBias } = NEWS_RULES
  const out = scores.map((row) => {
    const sym = String(row.id || '').split('-')[0]
    const news = signals?.symbols?.[sym]
    const useNews = !!(news && news.available)
    const momentumScore = row.score
    // News weight grows with the size of the read: 0 when neutral, full at |bias| >= 50.
    const newsWeight = useNews ? blendWeight * Math.min(1, Math.abs(news.bias) / fullWeightBias) : 0
    const score = newsWeight > 0 ? clamp(Math.round((1 - newsWeight) * momentumScore + newsWeight * news.score), 0, 100) : momentumScore
    const tone = scoreTone(score)
    const short = news?.label === 'BULLISH' ? 'BULL' : news?.label === 'BEARISH' ? 'BEAR' : 'FLAT'
    const flowMatch = /^BUY (\d+)%/.exec(row.reason || '')
    const flow = flowMatch ? `BUY ${flowMatch[1]}%` : ''
    const newsText = useNews ? `NEWS ${signed(news.bias)} ${short}` : 'NO NEWS'
    return {
      ...row,
      momentumScore,
      score,
      tone,
      color: TONE_COLOR[tone],
      newsBias: useNews ? news.bias : null,
      newsLabel: useNews ? news.label : null,
      newsTone: useNews ? (news.bias > 0 ? 'up' : news.bias < 0 ? 'down' : 'flat') : 'flat',
      newsCount: useNews ? news.count : 0,
      newsCoin: useNews ? sym : null,
      newsTop: useNews ? news.top : [],
      newsBull: useNews ? news.bull : 0,
      newsBear: useNews ? news.bear : 0,
      newsNeutral: useNews ? news.neutral : 0,
      newsRecent: useNews ? news.recent : 0,
      newsWeight: Math.round(newsWeight * 100),
      newsText: flow ? `${newsText} · ${flow}` : newsText,
      title: useNews
        ? `Momentum z ${row.side} -> ${momentumScore}/100. News ${news.label} ${signed(news.bias)} from ${news.count} ${storyWord(news.count)} (${news.bull} bull, ${news.bear} bear, ${news.neutral} neutral, last ${NEWS_RULES.windowHours} h). News weight ${Math.round(newsWeight * 100)}% of this score. Not financial advice.`
        : `Momentum z ${row.side} -> ${momentumScore}/100. No matching news in the last ${NEWS_RULES.windowHours} h, so news has no weight.`,
    }
  })
  out.sort((a, b) => b.score - a.score || (b.newsBias ?? -999) - (a.newsBias ?? -999))
  return out
}

/** News rule for the BTC 1H trade setup: +1 bullish, -1 bearish, 0 neutral / no news. */
export function newsRuleFor(news) {
  if (!news || !news.available) {
    return { active: false, score: 0, label: 'NO NEWS', bias: null, count: 0, text: `no matching news in ${NEWS_RULES.windowHours} h` }
  }
  const { ruleBand } = NEWS_RULES
  const score = news.bias >= ruleBand ? 1 : news.bias <= -ruleBand ? -1 : 0
  return {
    active: true,
    score,
    label: news.label,
    bias: news.bias,
    count: news.count,
    text: `${news.label} ${signed(news.bias)} · ${news.count} ${storyWord(news.count)}`,
  }
}
