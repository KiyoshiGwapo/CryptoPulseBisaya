/**
 * Live price stream. Tries Coinbase's public WebSocket feed first, then Kraken.
 * Both are free, keyless, and push trades as they happen. If neither connects,
 * the dashboard keeps working with the slower REST refresh.
 */

const COINBASE_SYMBOLS = [
  'BTC', 'ETH', 'XRP', 'BNB', 'SOL', 'DOGE', 'ADA', 'LINK', 'AVAX', 'XLM', 'TON', 'SHIB', 'SUI', 'HYPE',
  'BCH', 'LTC', 'HBAR', 'DOT', 'UNI', 'NEAR', 'ICP', 'AAVE', 'APT', 'PEPE', 'ETC', 'TAO', 'ARB', 'VET',
  'RENDER', 'ONDO', 'FET', 'CRO', 'FIL', 'ALGO', 'TIA', 'IMX', 'TRUMP', 'WLD', 'INJ', 'BONK', 'SEI',
  'ENA', 'JASMY', 'VIRTUAL', 'ZEC', 'FARTCOIN', 'STX', 'GRT', 'FLOKI', 'RUNE', 'LDO', 'GALA', 'WIF',
  'STRK', 'JUP', 'RAY', 'PENDLE', 'SAND', 'PYTH', 'BERA', 'CAKE', 'JTO', 'ZRO', 'AXS', 'NEO', 'ENS',
  'MANA', 'FLOW', 'CHZ', 'CRV', 'SNX', 'COMP', '1INCH', 'ROSE', 'BAT',
]

const KRAKEN_SYMBOLS = [
  'BTC', 'ETH', 'XRP', 'BNB', 'SOL', 'DOGE', 'ADA', 'LINK', 'AVAX', 'XLM', 'TON', 'SHIB', 'SUI', 'HYPE',
  'BCH', 'LTC', 'HBAR', 'DOT', 'UNI', 'NEAR', 'ICP', 'AAVE', 'APT', 'PEPE', 'ETC', 'TAO', 'ARB', 'VET',
  'RENDER', 'ONDO', 'FET', 'CRO', 'FIL', 'ALGO', 'TIA', 'IMX', 'TRUMP', 'WLD', 'INJ', 'BONK', 'SEI',
  'ENA', 'JASMY', 'VIRTUAL', 'ZEC', 'FARTCOIN', 'STX', 'GRT', 'FLOKI', 'RUNE', 'LDO', 'GALA', 'WIF',
  'STRK', 'JUP', 'RAY', 'PENDLE', 'SAND', 'PYTH', 'BERA', 'CAKE', 'JTO', 'ZRO', 'AXS', 'NEO', 'ENS',
  'MANA', 'FLOW', 'CHZ', 'CRV', 'SNX', 'COMP', '1INCH', 'XMR', 'TRX', 'BAT',
]

function toNumber(v) {
  const n = Number(v)
  return Number.isFinite(n) ? n : undefined
}

const PROVIDERS = [
  {
    name: 'Coinbase',
    url: 'wss://ws-feed.exchange.coinbase.com',
    subscribe() {
      return JSON.stringify({
        type: 'subscribe',
        product_ids: COINBASE_SYMBOLS.map((s) => `${s}-USD`),
        channels: ['ticker'],
      })
    },
    parse(msg) {
      if (msg.type !== 'ticker' || typeof msg.product_id !== 'string') return null
      const price = toNumber(msg.price)
      if (price == null || price <= 0) return null
      const open = toNumber(msg.open_24h)
      return [
        {
          symbol: msg.product_id.split('-')[0],
          price,
          change24h: open && open > 0 ? ((price - open) / open) * 100 : undefined,
        },
      ]
    },
  },
  {
    name: 'Kraken',
    url: 'wss://ws.kraken.com/v2',
    subscribe() {
      return JSON.stringify({
        method: 'subscribe',
        params: { channel: 'ticker', symbol: KRAKEN_SYMBOLS.map((s) => `${s}/USD`) },
      })
    },
    parse(msg) {
      if (msg.channel !== 'ticker' || !Array.isArray(msg.data)) return null
      const ticks = []
      for (const row of msg.data) {
        const price = toNumber(row.last)
        if (price == null || price <= 0 || typeof row.symbol !== 'string') continue
        ticks.push({
          symbol: row.symbol.split('/')[0],
          price,
          change24h: toNumber(row.change_pct),
        })
      }
      return ticks.length ? ticks : null
    },
  },
]

const CONNECT_TIMEOUT_MS = 9000
const RETRY_MS = 30000

/**
 * Open the live stream. Returns a function that closes it for good.
 * onTick(symbol, { price, change24h }) fires for every update.
 * onState({ state: 'connecting' | 'live' | 'off', provider }) fires on changes.
 */
export function connectRealtime({ onTick, onState } = {}) {
  let closed = false
  let providerIndex = 0
  let socket = null
  let gotData = false
  let guardTimer = null
  let retryTimer = null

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
        // This provider was working. Try it again before moving on.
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
        sock.send(provider.subscribe())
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
      const ticks = provider.parse(msg)
      if (!ticks) return
      if (!gotData) {
        gotData = true
        clearTimeout(guardTimer)
        emit('live', provider.name)
      }
      for (const tick of ticks) onTick?.(tick.symbol, tick)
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
