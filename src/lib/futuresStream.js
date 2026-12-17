/**
 * Live perpetual-futures data from MEXC or Bitunix public WebSockets (read-only,
 * no keys). Normalises both exchanges to one shape:
 *
 * onQuote({ last, mark, index, bid, ask, fundingPct, nextFunding, fundingIntervalH,
 *           oiContracts, high24, low24, baseVol24, quoteVol24, changePct, changeLabel })
 *   Only the fields the message carries are set; the hook merges them.
 *   fundingPct is per funding interval, in percent (0.01 = 0.01%).
 * onTrade({ price, size, side, t })   size in coins (MEXC contracts × contractSize); side +1 buy, −1 sell
 * onState({ state: 'connecting' | 'live' | 'off', exchange })
 *
 * Verified against the official docs and the live feeds on 2026-12-17:
 *  MEXC   wss://contract.mexc.com/edge   sub.ticker / sub.deal, ping {"method":"ping"} every 10–20 s
 *  Bitunix wss://fapi.bitunix.com/public/ ch price / ticker / trade / depth_book1,
 *          ping {"op":"ping","ping":<sec>}; max 5 messages/s per connection
 */

export const FUTURES_EXCHANGES = ['MEXC', 'BITUNIX']
export const FUTURES_COINS = ['BTC', 'ETH', 'SOL', 'XRP']

const num = (v) => {
  const n = Number(v)
  return Number.isFinite(n) ? n : undefined
}

function mexcAdapter(coin, contractSize) {
  const symbol = `${coin}_USDT`
  return {
    url: 'wss://contract.mexc.com/edge',
    subscribe: () => [
      { method: 'sub.ticker', param: { symbol } },
      { method: 'sub.deal', param: { symbol } },
    ],
    ping: () => ({ method: 'ping' }),
    pingMs: 15000,
    parse(msg, emit) {
      if (msg.symbol !== symbol) return false
      if (msg.channel === 'push.ticker' && msg.data) {
        const d = msg.data
        emit.quote({
          last: num(d.lastPrice),
          mark: num(d.fairPrice),
          index: num(d.indexPrice),
          bid: num(d.bid1),
          ask: num(d.ask1),
          fundingPct: d.fundingRate != null ? num(d.fundingRate) * 100 : undefined, // fraction → %
          oiContracts: num(d.holdVol),
          high24: num(d.high24Price),
          low24: num(d.lower24Price),
          baseVol24: num(d.volume24) != null && contractSize() ? num(d.volume24) * contractSize() : undefined,
          quoteVol24: num(d.amount24),
          changePct: d.riseFallRate != null ? num(d.riseFallRate) * 100 : undefined,
          changeLabel: 'DAY CHG (UTC+8)',
        })
        return true
      }
      if (msg.channel === 'push.deal') {
        const size = contractSize()
        const list = Array.isArray(msg.data) ? msg.data : msg.data ? [msg.data] : []
        for (const d of list) {
          const price = num(d.p)
          const vol = num(d.v)
          if (!(price > 0) || !(vol > 0) || !size) continue
          emit.trade({ price, size: vol * size, side: d.T === 2 ? -1 : 1, t: num(d.t) || Date.now() })
        }
        return true
      }
      return false
    },
  }
}

function bitunixAdapter(coin) {
  const symbol = `${coin}USDT`
  return {
    url: 'wss://fapi.bitunix.com/public/',
    subscribe: () => [
      {
        op: 'subscribe',
        args: [
          { symbol, ch: 'price' },
          { symbol, ch: 'ticker' },
          { symbol, ch: 'trade' },
          { symbol, ch: 'depth_book1' },
        ],
      },
    ],
    ping: () => ({ op: 'ping', ping: Math.floor(Date.now() / 1000) }),
    pingMs: 15000,
    parse(msg, emit) {
      if (msg.symbol !== symbol || !msg.data) return false
      const d = msg.data
      if (msg.ch === 'price') {
        const ft = Date.parse(d.ft)
        const nft = Date.parse(d.nft)
        emit.quote({
          mark: num(d.mp),
          index: num(d.ip),
          fundingPct: num(d.fr), // Bitunix already quotes funding in percent
          nextFunding: Number.isFinite(nft) ? nft : undefined,
          fundingIntervalH: Number.isFinite(ft) && Number.isFinite(nft) && nft > ft ? Math.round((nft - ft) / 3600000) : undefined,
        })
        return true
      }
      if (msg.ch === 'ticker') {
        emit.quote({
          last: num(d.la),
          high24: num(d.h),
          low24: num(d.l),
          baseVol24: num(d.b),
          quoteVol24: num(d.q),
          changePct: num(d.r), // percent
          changeLabel: '24H CHG',
        })
        return true
      }
      if (msg.ch === 'depth_book1') {
        const bid = Array.isArray(d.b) && d.b[0] ? num(d.b[0][0]) : undefined
        const ask = Array.isArray(d.a) && d.a[0] ? num(d.a[0][0]) : undefined
        if (bid > 0 && ask > 0) emit.quote({ bid, ask })
        return true
      }
      if (msg.ch === 'trade' && Array.isArray(d)) {
        for (const tr of d) {
          const price = num(tr.p)
          const size = num(tr.v)
          if (!(price > 0) || !(size > 0)) continue
          const t = Date.parse(tr.t)
          emit.trade({ price, size, side: tr.s === 'sell' ? -1 : 1, t: Number.isFinite(t) ? t : Date.now() })
        }
        return true
      }
      return false
    },
  }
}

const CONNECT_TIMEOUT_MS = 10000
const RETRY_MS = 5000

/**
 * Opens the futures stream for one exchange + coin. getContractSize() returns
 * the MEXC contract size (coins per contract) once it is known.
 * Returns a function that closes it for good.
 */
export function connectFutures({ exchange, coin, getContractSize = () => undefined, onQuote, onTrade, onState }) {
  const adapter = exchange === 'BITUNIX' ? bitunixAdapter(coin) : mexcAdapter(coin, getContractSize)
  let closed = false
  let socket = null
  let gotData = false
  let pingTimer = null
  let guardTimer = null
  let retryTimer = null

  const emitState = (state) => {
    if (!closed) onState?.({ state, exchange })
  }
  const emit = { quote: (q) => onQuote?.(q), trade: (t) => onTrade?.(t) }

  const stop = (sock) => {
    clearInterval(pingTimer)
    clearTimeout(guardTimer)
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
      emitState('off')
      return
    }
    gotData = false
    emitState('connecting')
    let sock
    try {
      sock = new WebSocket(adapter.url)
    } catch {
      emitState('off')
      retryTimer = setTimeout(connect, RETRY_MS)
      return
    }
    socket = sock

    const fail = () => {
      if (socket !== sock) return
      stop(sock)
      socket = null
      emitState(gotData ? 'connecting' : 'off')
      clearTimeout(retryTimer)
      retryTimer = setTimeout(connect, gotData ? 1500 : RETRY_MS)
    }

    sock.onopen = () => {
      if (socket !== sock) return
      try {
        for (const m of adapter.subscribe()) sock.send(JSON.stringify(m))
      } catch {
        fail()
        return
      }
      pingTimer = setInterval(() => {
        try {
          sock.send(JSON.stringify(adapter.ping()))
        } catch {
          /* the close handler reconnects */
        }
      }, adapter.pingMs)
      guardTimer = setTimeout(() => {
        if (socket === sock && !gotData) fail()
      }, CONNECT_TIMEOUT_MS)
    }

    sock.onmessage = (event) => {
      if (socket !== sock || typeof event.data !== 'string') return
      let msg
      try {
        msg = JSON.parse(event.data)
      } catch {
        return
      }
      if (adapter.parse(msg, emit) && !gotData) {
        gotData = true
        clearTimeout(guardTimer)
        emitState('live')
      }
    }

    sock.onerror = fail
    sock.onclose = fail
  }

  connect()

  return () => {
    closed = true
    clearTimeout(retryTimer)
    stop(socket)
    socket = null
  }
}
