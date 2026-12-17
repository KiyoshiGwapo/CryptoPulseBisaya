/**
 * Live crypto market microstructure for the Trading System page: for each coin,
 * best bid/ask with sizes, every trade with size and aggressor side, and 24 h
 * stats. Read-only public feeds, no keys. Tries Coinbase first, then Kraken.
 *
 * onBook(sym, { bid, ask, qb, qa })
 * onTrade(sym, { price, size, side, t })   side +1 buyer-initiated, -1 seller-initiated; t = local ms
 * onStats(sym, { last, open24, high24, low24, vol24 })
 * onState({ state: 'connecting' | 'live' | 'off', provider })
 */

export const DESK_SYMBOLS = ['BTC', 'ETH', 'SOL', 'XRP']

const num = (v) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : undefined
}

/** Lee-Ready style: at/above the ask is a buy, at/below the bid a sell, else the feed's side. */
function aggressor(price, book, fallback) {
  if (book) {
    if (price >= book.ask) return 1
    if (price <= book.bid) return -1
  }
  return fallback
}

const validBook = (b) => b.bid > 0 && b.ask >= b.bid && b.qb >= 0 && b.qa >= 0

const PROVIDERS = [
  {
    name: 'COINBASE',
    url: 'wss://ws-feed.exchange.coinbase.com',
    subscribe: (syms) => [{ type: 'subscribe', product_ids: syms.map((s) => `${s}-USD`), channels: ['ticker'] }],
    // Coinbase's ticker fires on every trade and carries the top of book and 24 h stats.
    parse(msg, books) {
      if (msg.type !== 'ticker' || typeof msg.product_id !== 'string') return null
      const sym = msg.product_id.split('-')[0]
      const out = { sym }
      const book = { bid: num(msg.best_bid), ask: num(msg.best_ask), qb: num(msg.best_bid_size), qa: num(msg.best_ask_size) }
      if (validBook(book)) out.book = book
      const price = num(msg.price)
      const size = num(msg.last_size)
      if (price > 0 && size > 0) {
        out.trades = [{ price, size, side: aggressor(price, books[sym], msg.side === 'sell' ? -1 : 1), t: Date.now() }]
      }
      const open24 = num(msg.open_24h)
      if (price > 0 && open24 > 0) {
        out.stats = { last: price, open24, high24: num(msg.high_24h), low24: num(msg.low_24h), vol24: num(msg.volume_24h) }
      }
      return out
    },
  },
  {
    name: 'KRAKEN',
    url: 'wss://ws.kraken.com/v2',
    subscribe: (syms) => [
      { method: 'subscribe', params: { channel: 'ticker', symbol: syms.map((s) => `${s}/USD`), event_trigger: 'bbo' } },
      { method: 'subscribe', params: { channel: 'trade', symbol: syms.map((s) => `${s}/USD`), snapshot: false } },
    ],
    parse(msg, books) {
      if (!Array.isArray(msg.data) || !msg.data.length) return null
      const sym = String(msg.data[0].symbol || '').split('/')[0]
      if (msg.channel === 'ticker') {
        const r = msg.data[0]
        const out = { sym }
        const book = { bid: num(r.bid), ask: num(r.ask), qb: num(r.bid_qty), qa: num(r.ask_qty) }
        if (validBook(book)) out.book = book
        const last = num(r.last)
        const pct = num(r.change_pct)
        if (last > 0 && pct != null) {
          out.stats = { last, open24: last / (1 + pct / 100), high24: num(r.high), low24: num(r.low), vol24: num(r.volume) }
        }
        return out
      }
      if (msg.channel === 'trade') {
        const trades = []
        for (const r of msg.data) {
          const price = num(r.price)
          const size = num(r.qty)
          if (!(price > 0) || !(size > 0)) continue
          trades.push({ price, size, side: aggressor(price, books[sym], r.side === 'sell' ? -1 : 1), t: Date.now() })
        }
        return trades.length ? { sym, trades } : null
      }
      return null
    },
  },
]

const CONNECT_TIMEOUT_MS = 9000
const RETRY_MS = 15000

/** Opens the stream. Returns a function that closes it for good. */
export function connectMarketStream({ symbols = DESK_SYMBOLS, onBook, onTrade, onStats, onState } = {}) {
  let closed = false
  let providerIndex = 0
  let socket = null
  let gotData = false
  let guardTimer = null
  let retryTimer = null
  let books = {}
  const wanted = new Set(symbols)

  const emit = (state, provider) => {
    if (!closed) onState?.({ state, provider: provider ?? null })
  }
  const schedule = (fn, ms) => {
    clearTimeout(retryTimer)
    retryTimer = setTimeout(() => {
      if (!closed) fn()
    }, ms)
  }
  const cleanup = (sock) => {
    if (!sock) return
    sock.onopen = null
    sock.onmessage = null
    sock.onerror = null
    sock.onclose = null
    try {
      sock.close()
    } catch {
      /* already closed */
    }
  }

  function connect() {
    if (closed) return
    if (typeof WebSocket === 'undefined') {
      emit('off')
      return
    }
    if (providerIndex >= PROVIDERS.length) {
      emit('off')
      providerIndex = 0
      schedule(connect, RETRY_MS)
      return
    }
    const provider = PROVIDERS[providerIndex]
    gotData = false
    books = {}
    emit('connecting', provider.name)

    let sock
    try {
      sock = new WebSocket(provider.url)
    } catch {
      providerIndex += 1
      schedule(connect, 500)
      return
    }
    socket = sock

    const fail = () => {
      if (socket !== sock) return
      clearTimeout(guardTimer)
      cleanup(sock)
      socket = null
      if (gotData) {
        gotData = false
        emit('connecting', provider.name)
        schedule(connect, 2000)
      } else {
        providerIndex += 1
        schedule(connect, 300)
      }
    }

    sock.onopen = () => {
      if (socket !== sock) return
      try {
        for (const m of provider.subscribe(symbols)) sock.send(JSON.stringify(m))
      } catch {
        fail()
        return
      }
      clearTimeout(guardTimer)
      guardTimer = setTimeout(() => {
        if (socket === sock && !gotData) fail()
      }, CONNECT_TIMEOUT_MS)
    }

    sock.onmessage = (event) => {
      if (socket !== sock) return
      let msg
      try {
        msg = JSON.parse(event.data)
      } catch {
        return
      }
      const out = provider.parse(msg, books)
      if (!out || !wanted.has(out.sym)) return
      if (!out.book && !out.trades && !out.stats) return
      if (!gotData) {
        gotData = true
        clearTimeout(guardTimer)
        emit('live', provider.name)
      }
      // trades are classified against the book *before* this update
      if (out.trades) for (const t of out.trades) onTrade?.(out.sym, t)
      if (out.book) {
        books[out.sym] = out.book
        onBook?.(out.sym, out.book)
      }
      if (out.stats) onStats?.(out.sym, out.stats)
    }

    sock.onerror = fail
    sock.onclose = fail
  }

  connect()

  return () => {
    closed = true
    clearTimeout(guardTimer)
    clearTimeout(retryTimer)
    cleanup(socket)
    socket = null
  }
}

/**
 * Recent real 1-minute candles from Coinbase's public REST API (read-only GET).
 * Returns oldest-first [{ t (ms), o, h, l, c, v }], or [] if the request fails.
 */
export async function fetchMinuteCandles(sym, signal) {
  try {
    const res = await fetch(`https://api.exchange.coinbase.com/products/${sym}-USD/candles?granularity=60`, { signal })
    if (!res.ok) return []
    const rows = await res.json()
    if (!Array.isArray(rows)) return []
    return rows
      .filter((r) => Array.isArray(r) && r.length >= 6)
      .map(([t, l, h, o, c, v]) => ({ t: t * 1000, o: +o, h: +h, l: +l, c: +c, v: +v }))
      .filter((k) => k.o > 0 && k.c > 0)
      .sort((a, b) => a.t - b.t)
  } catch {
    return []
  }
}
