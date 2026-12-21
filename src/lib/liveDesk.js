/**
 * Live desk engine for the Trading System page.
 *
 * Takes the real market stream (src/lib/marketStream.js) and real 1-minute
 * candles from Coinbase, and every 500 ms builds the data for every DESK panel
 * plus the Quant Lab snapshot (BTC runs through src/lib/quantLab.js).
 * Nothing here is random or invented: every number comes from the feed.
 */

import { createQuantLab, normCdf, TICK_MS } from './quantLab'
import { DESK_SYMBOLS } from './marketStream'

const DT = TICK_MS / 1000
const MAX_TICKS = 1200 // 10 minutes of 500 ms mids
const MAX_CANDLES = 60
const BIG_PRINT_USD = 50000
const HORIZONS = [
  { key: '10S', sec: 10 },
  { key: '30S', sec: 30 },
  { key: '1M', sec: 60 },
  { key: '2M', sec: 120 },
  { key: '5M', sec: 300 },
  { key: '10M', sec: 600 },
]
const LADDER = [
  { key: '1M', sec: 60 },
  { key: '5M', sec: 300 },
]

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const fmtUtcMs = (ms) => new Date(ms).toISOString().slice(11, 23)
const fmtUtc = (ms) => new Date(ms).toISOString().slice(11, 19)

function priceFmt(sym, v) {
  if (v == null || !Number.isFinite(v)) return '—'
  const d = v >= 1000 ? 2 : v >= 10 ? 2 : 4
  return v.toLocaleString('en-US', { minimumFractionDigits: d, maximumFractionDigits: d })
}

function sizeFmt(v) {
  if (v >= 100) return v.toFixed(0)
  if (v >= 1) return v.toFixed(2)
  return v.toFixed(4)
}

function makeCoin(sym) {
  return {
    sym,
    book: null,
    stats: null,
    mids: [], // 500 ms mids, oldest first
    candles: [], // 1-minute candles, oldest first
    tickTrades: [], // trades since the last tick
    recent: [], // trades in the last 60 s
    sessionTrades: 0,
    sessionHigh: -Infinity,
    sessionLow: Infinity,
    highLowArmedAt: 0,
    lastHighLowEvent: 0,
  }
}

export function createLiveDesk() {
  const coins = Object.fromEntries(DESK_SYMBOLS.map((s) => [s, makeCoin(s)]))
  const btc = coins.BTC
  const lab = createQuantLab()
  let labSnap = null
  let tickCount = 0
  let events = []
  let eventSeq = 0
  let tape = []
  let tapeSeq = 0
  let bigPrints = []
  let bigPrints100 = [] // every trade >= $100,000 across all coins, for the big prints strip
  let feedVenue = 'COINBASE'
  const series = { bars: [], spreadBps: [], tickVol: [], strip: [], perThirty: [] }
  let lastRegime = null
  let regimeCandidate = null
  let regimeHeld = 0
  let lastBurst = 0
  let lastSpreadEvent = 0
  let thirtyBucket = null

  function addEvent(now, tag, tone, sym, parts) {
    events = [{ id: `e${++eventSeq}`, time: fmtUtcMs(now), fresh: true, tag, tone, sym, parts }, ...events.map((e) => (e.fresh ? { ...e, fresh: false } : e))].slice(0, 12)
  }

  /* ---------- inputs ---------- */

  function seedCandles(sym, candles) {
    const c = coins[sym]
    if (!c || !candles.length) return
    // keep any live candle that is newer than the REST data
    const lastSeed = candles[candles.length - 1].t
    const live = c.candles.filter((k) => k.t > lastSeed)
    c.candles = [...candles.map((k) => ({ ...k })), ...live].slice(-MAX_CANDLES)
  }

  function onBook(sym, b) {
    const c = coins[sym]
    if (c) c.book = b
  }

  function onStats(sym, s) {
    const c = coins[sym]
    if (c) c.stats = s
  }

  function onTrade(sym, t) {
    const c = coins[sym]
    if (!c) return
    c.tickTrades.push(t)
    c.sessionTrades++
    const notional = t.price * t.size
    if (notional >= BIG_PRINT_USD) {
      const side = t.side > 0 ? 'BUY' : 'SELL'
      bigPrints = [{ id: `p${t.t}-${sym}-${bigPrints.length}`, sym, side, size: t.size, price: t.price, notional, t: t.t }, ...bigPrints].slice(0, 6)
      if (notional >= 100000) {
        bigPrints100 = [{ id: `b${t.t}-${sym}-${bigPrints100.length}`, sym, venue: feedVenue, side, size: t.size, price: t.price, notional, t: t.t }, ...bigPrints100].slice(0, 12)
      }
      addEvent(t.t, 'PRINT', t.side > 0 ? 'green' : 'red', `${sym}-USD`, [
        { t: `${side} ${sizeFmt(t.size)} ${sym} @ ${priceFmt(sym, t.price)} · ` },
        { t: `$${Math.round(notional).toLocaleString('en-US')}`, c: t.side > 0 ? 'green' : 'red' },
      ])
    }
    if (sym === 'BTC') {
      tape = [{ id: `t${++tapeSeq}`, px: t.price, sz: t.size, side: t.side > 0 ? 'BUY' : 'SELL', fresh: true }, ...tape.map((r) => (r.fresh ? { ...r, fresh: false } : r))].slice(0, 10)
    }
  }

  function onFeedState(st, now = Date.now()) {
    if (st.provider) feedVenue = st.provider
    if (st.state === 'live') addEvent(now, 'FEED', 'cyan', st.provider || '—', [{ t: 'CONNECTED · READ-ONLY PUBLIC FEED' }])
    else if (st.state === 'off') addEvent(now, 'FEED', 'red', '—', [{ t: 'FEED OFFLINE · RETRYING', c: 'red' }])
    if (st.state !== 'live') for (const c of Object.values(coins)) c.book = null // never tick on a stale book
  }

  /* ---------- per-coin helpers ---------- */

  function priceAgo(c, sec, now) {
    const n = Math.round(sec / DT)
    if (c.mids.length > n) return c.mids[c.mids.length - 1 - n]
    // fall back to real 1-minute candles: close of the last candle that ended by then
    const target = now - sec * 1000
    for (let i = c.candles.length - 1; i >= 0; i--) {
      if (c.candles[i].t + 60000 <= target) return c.candles[i].c
    }
    return null
  }

  /** sd of 1-minute log returns from real candles, as a fraction. */
  function sigma1m(c) {
    const k = c.candles
    if (k.length < 6) return null
    const rs = []
    for (let i = 1; i < k.length; i++) rs.push(Math.log(k[i].c / k[i - 1].c))
    const m = rs.reduce((a, b) => a + b, 0) / rs.length
    const v = rs.reduce((a, b) => a + (b - m) * (b - m), 0) / rs.length
    return Math.sqrt(v) || null
  }

  function flow(c, now, windowMs) {
    let buy = 0
    let sell = 0
    let n = 0
    for (const t of c.recent) {
      if (now - t.t > windowMs) continue
      n++
      if (t.side > 0) buy += t.size
      else sell += t.size
    }
    const total = buy + sell
    return { buy, sell, total, n, share: total > 0 ? buy / total : 0.5, imb: total > 0 ? (buy - sell) / total : 0 }
  }

  function correlation(a, b) {
    const ka = new Map(a.candles.map((k) => [k.t, k.c]))
    const xs = []
    const ys = []
    let prev = null
    for (const k of b.candles) {
      const ca = ka.get(k.t)
      if (ca == null) continue
      if (prev) {
        xs.push(Math.log(ca / prev.a))
        ys.push(Math.log(k.c / prev.b))
      }
      prev = { a: ca, b: k.c }
    }
    const n = xs.length
    if (n < 10) return null
    const mx = xs.reduce((s, v) => s + v, 0) / n
    const my = ys.reduce((s, v) => s + v, 0) / n
    let sxx = 0
    let syy = 0
    let sxy = 0
    for (let i = 0; i < n; i++) {
      sxx += (xs[i] - mx) ** 2
      syy += (ys[i] - my) ** 2
      sxy += (xs[i] - mx) * (ys[i] - my)
    }
    return sxx > 0 && syy > 0 ? sxy / Math.sqrt(sxx * syy) : null
  }

  /* ---------- tick ---------- */

  function tick(now = Date.now()) {
    if (!btc.book) return null
    tickCount++

    for (const c of Object.values(coins)) {
      const trades = c.tickTrades
      c.tickTrades = []
      for (const t of trades) c.recent.push(t)
      while (c.recent.length && now - c.recent[0].t > 60000) c.recent.shift()
      if (!c.book) {
        c.lastTickTrades = trades
        continue
      }
      const mid = (c.book.bid + c.book.ask) / 2
      c.mids.push(mid)
      if (c.mids.length > MAX_TICKS) c.mids.shift()
      c.lastTickTrades = trades
      // live 1-minute candle
      const minute = Math.floor(now / 60000) * 60000
      const last = c.candles[c.candles.length - 1]
      if (last && last.t === minute) {
        last.h = Math.max(last.h, mid)
        last.l = Math.min(last.l, mid)
        last.c = mid
      } else if (!last || minute > last.t) {
        c.candles.push({ t: minute, o: last ? last.c : mid, h: mid, l: mid, c: mid, v: 0 })
        if (c.candles.length > MAX_CANDLES) c.candles.shift()
      }
      const cur = c.candles[c.candles.length - 1]
      for (const t of trades) cur.v += t.size
      // session high / low events (armed after 60 s so the first ticks don't spam)
      if (!c.highLowArmedAt) c.highLowArmedAt = now + 60000
      if (mid > c.sessionHigh || mid < c.sessionLow) {
        const isHigh = mid > c.sessionHigh
        c.sessionHigh = Math.max(c.sessionHigh, mid)
        c.sessionLow = Math.min(c.sessionLow, mid)
        if (now > c.highLowArmedAt && now - c.lastHighLowEvent > 15000) {
          c.lastHighLowEvent = now
          addEvent(now, isHigh ? 'HIGH' : 'LOW', isHigh ? 'green' : 'red', `${c.sym}-USD`, [{ t: `NEW SESSION ${isHigh ? 'HIGH' : 'LOW'} ${priceFmt(c.sym, mid)}` }])
        }
      }
    }

    /* ---- BTC through the 10 quant models ---- */
    const b = btc.book
    const btcTrades = btc.lastTickTrades || []
    const snap = lab.step({ bid: b.bid, ask: b.ask, qb: b.qb, qa: b.qa, trades: btcTrades, now })
    if (snap) labSnap = snap

    const mid = (b.bid + b.ask) / 2
    const spreadUsd = b.ask - b.bid
    const spreadBps = (spreadUsd / mid) * 1e4

    /* ---- BTC per-tick series ---- */
    let buyVol = 0
    let sellVol = 0
    let maxTrade = 0
    for (const t of btcTrades) {
      if (t.side > 0) buyVol += t.size
      else sellVol += t.size
      maxTrade = Math.max(maxTrade, t.size)
    }
    const vol = buyVol + sellVol
    series.bars.push({ vol, buyVol, sellVol, maxTrade })
    if (series.bars.length > 18) series.bars.shift()
    series.spreadBps.push(spreadBps)
    if (series.spreadBps.length > 120) series.spreadBps.shift()
    series.tickVol.push(vol)
    if (series.tickVol.length > 30) series.tickVol.shift()
    const bucket = Math.floor(now / 30000)
    if (thirtyBucket !== bucket) {
      thirtyBucket = bucket
      series.perThirty.push(0)
      if (series.perThirty.length > 10) series.perThirty.shift()
    }
    series.perThirty[series.perThirty.length - 1] += btcTrades.length

    /* ---- events from the models ---- */
    if (labSnap) {
      // log a regime change only once it has held for 10 ticks (5 s)
      const regime = ['CALM', 'ACTIVE', 'STRESS'][labSnap.hmm.guess]
      if (regime === regimeCandidate) regimeHeld++
      else {
        regimeCandidate = regime
        regimeHeld = 1
      }
      if (regimeHeld === 10 && regime !== lastRegime) {
        if (lastRegime && tickCount > 60) {
          const tone = labSnap.hmm.guess === 2 ? 'red' : labSnap.hmm.guess === 1 ? 'amber' : 'green'
          addEvent(now, 'REGIME', tone, 'BTC-USD', [
            { t: `HMM ${lastRegime} → ` },
            { t: regime, c: tone },
            { t: ` · HELD 5 S · P ${(labSnap.hmm.probs[labSnap.hmm.guess] * 100).toFixed(0)}%` },
          ])
        }
        lastRegime = regime
      }
      const hk = labSnap.hawkes
      if (tickCount > 60 && hk.mu > 0 && hk.lambda > 3 * hk.mu && now - lastBurst > 10000) {
        lastBurst = now
        addEvent(now, 'BURST', 'amber', 'BTC-USD', [{ t: `HAWKES λ ${hk.lambda.toFixed(1)}/S · ${(hk.lambda / hk.mu).toFixed(1)}× BASE` }])
      }
    }
    const sorted = [...series.spreadBps].sort((x, y) => x - y)
    const medSpread = sorted[Math.floor(sorted.length / 2)] || spreadBps
    if (tickCount > 60 && spreadBps > 4 * Math.max(medSpread, 0.01) && now - lastSpreadEvent > 15000) {
      lastSpreadEvent = now
      addEvent(now, 'SPREAD', 'red', 'BTC-USD', [{ t: `SPREAD $${spreadUsd.toFixed(2)} · ${(spreadBps / Math.max(medSpread, 0.01)).toFixed(1)}× MEDIAN` }])
    }

    /* ---- per-coin derived values ---- */
    const perCoin = {}
    for (const c of Object.values(coins)) {
      if (!c.book) continue
      const m = (c.book.bid + c.book.ask) / 2
      const s1 = sigma1m(c)
      const moves = HORIZONS.map((hz) => {
        const p0 = priceAgo(c, hz.sec, now)
        return p0 ? Math.round(((m - p0) / p0) * 1e4) : null
      })
      const f60 = flow(c, now, 60000)
      const ladder = LADDER.map((hz) => {
        const p0 = priceAgo(c, hz.sec, now)
        const ret = p0 ? (m - p0) / p0 : null
        const z = ret != null && s1 ? ret / (s1 * Math.sqrt(hz.sec / 60)) : null
        return { hz, ret, z }
      })
      perCoin[c.sym] = { mid: m, moves, f60, ladder, sigma1m: s1 }
    }

    const bf10 = flow(btc, now, 10000)
    const bf60 = perCoin.BTC.f60
    const rate10 = bf10.n / 10

    // score strip: BTC 1M score every 5 s
    const btcScore1m = perCoin.BTC.ladder[0].z == null ? 50 : Math.round(50 + 50 * Math.tanh(perCoin.BTC.ladder[0].z / 2))
    if (tickCount % 10 === 1) {
      series.strip.push(btcScore1m)
      if (series.strip.length > 12) series.strip.shift()
    }

    /* ---------- desk snapshot ---------- */
    const stats = btc.stats
    const change24 = stats && stats.open24 ? ((mid - stats.open24) / stats.open24) * 100 : null

    const ticker = [
      ...DESK_SYMBOLS.filter((s) => coins[s].stats && perCoin[s]).map((s) => {
        const st = coins[s].stats
        const p = perCoin[s].mid
        const ch = ((p - st.open24) / st.open24) * 100
        return {
          id: `c-${s}`,
          who: `${s}-USD`,
          text: `$${priceFmt(s, p)} · 24H H ${priceFmt(s, st.high24)} L ${priceFmt(s, st.low24)} · VOL ${st.vol24 ? Math.round(st.vol24).toLocaleString('en-US') : '—'}`,
          value: `${ch >= 0 ? '+' : ''}${ch.toFixed(2)}%`,
          up: ch >= 0,
        }
      }),
      ...bigPrints.slice(0, 4).map((p) => ({
        id: p.id,
        who: `BIG PRINT ${p.sym}`,
        text: `${fmtUtc(p.t)} · ${p.side} ${sizeFmt(p.size)} @ ${priceFmt(p.sym, p.price)}`,
        value: `$${Math.round(p.notional).toLocaleString('en-US')}`,
        up: p.side === 'BUY',
      })),
    ]

    const matrixRows = DESK_SYMBOLS.filter((s) => perCoin[s]).map((s) => ({ sym: s, cells: perCoin[s].moves }))
    const selected = matrixRows.map((row, r) => {
      let best = -1
      let bi = 0
      row.cells.forEach((v, i) => {
        if (v != null && Math.abs(v) > best) {
          best = Math.abs(v)
          bi = i
        }
      })
      return [r, bi]
    })

    const corrSyms = DESK_SYMBOLS.filter((s) => coins[s].candles.length > 10)
    const corr = []
    for (let i = 0; i < corrSyms.length; i++) {
      for (let j = i + 1; j < corrSyms.length; j++) {
        const v = correlation(coins[corrSyms[i]], coins[corrSyms[j]])
        if (v != null) corr.push({ a: corrSyms[i], b: corrSyms[j], v })
      }
    }

    const scores = []
    for (const s of DESK_SYMBOLS) {
      const pc = perCoin[s]
      if (!pc) continue
      const c = coins[s]
      for (const { hz, ret, z } of pc.ladder) {
        const score = z == null ? 50 : Math.round(50 + 50 * Math.tanh(z / 2))
        const tone = score >= 65 ? 'green' : score <= 35 ? 'red' : 'amber'
        const color = tone === 'green' ? '#34e89e' : tone === 'red' ? '#ff3b5c' : '#f5a524'
        const n = Math.round(hz.sec / DT)
        const window = c.mids.slice(-n)
        const spark = []
        if (window.length >= 7) {
          const lo = Math.min(...window)
          const hi = Math.max(...window)
          for (let i = 0; i < 7; i++) {
            const v = window[Math.round((i * (window.length - 1)) / 6)]
            spark.push(hi > lo ? 10 + ((v - lo) / (hi - lo)) * 80 : 50)
          }
        } else {
          for (let i = 0; i < 7; i++) spark.push(50)
        }
        scores.push({
          id: `${s}-${hz.key}`,
          score,
          main: `${s} ${hz.key} MOMENTUM`,
          reason: z == null ? 'COLLECTING HISTORY' : `BUY ${(pc.f60.share * 100).toFixed(0)}% · ${pc.f60.n} TRADES/MIN`,
          side: z == null ? '—' : `z ${z >= 0 ? '+' : ''}${z.toFixed(2)}`,
          pnl: ret == null ? 0 : ret * 100,
          pos: pc.f60.share * 100,
          spark,
          tone,
          color,
        })
      }
    }
    scores.sort((x, y) => y.score - x.score)

    const maxBarVol = Math.max(...series.bars.map((x) => x.vol), 1e-9)
    const riverBars = series.bars.map((x) => {
      if (x.vol <= 0) return { h: 2, tip: 0, amber: 0, mid: 0 }
      return {
        h: 6 + (94 * x.vol) / maxBarVol,
        mid: (x.buyVol / x.vol) * 85,
        amber: (x.sellVol / x.vol) * 85,
        tip: Math.min(15, (x.maxTrade / x.vol) * 15),
      }
    })
    const maxTickVol = Math.max(...series.tickVol, 1e-9)
    const lastSpreads = series.spreadBps.slice(-24)
    const maxSpread = Math.max(...lastSpreads, 1e-9)
    // buy share in 12 × 5 s windows over the last minute
    const meter = []
    for (let i = 11; i >= 0; i--) {
      let bv = 0
      let tv = 0
      for (const t of btc.recent) {
        const age = now - t.t
        if (age >= i * 5000 && age < (i + 1) * 5000) {
          tv += t.size
          if (t.side > 0) bv += t.size
        }
      }
      meter.push(tv > 0 ? Math.max(4, (bv / tv) * 100) : 4)
    }
    const maxThirty = Math.max(...series.perThirty, 1)

    const lab1 = labSnap
    const sigma60 = lab1 ? lab1.garch.sigma1mBps : (perCoin.BTC.sigma1m || 0) * 1e4
    const barrier = Math.max(2, Math.round(2 * ((perCoin.BTC.sigma1m || 0) * 1e4 || sigma60)))
    const pTouch = sigma60 > 0 ? Math.min(1, 2 * (1 - normCdf(barrier / sigma60))) : 0

    const desk = {
      clock: fmtUtc(now),
      // Coinbase spot mids (USD) per coin, for the futures basis
      spot: Object.fromEntries(Object.entries(perCoin).map(([s, pc]) => [s, pc.mid])),
      header: {
        btc: mid,
        change24,
        trades: btc.sessionTrades,
        spreadUsd,
        spreadBps,
        buyShare: bf60.share,
        regime: lab1 ? ['CALM', 'ACTIVE', 'STRESS'][lab1.hmm.guess] : '—',
        regimeTone: lab1 ? ['green', 'amber', 'red'][lab1.hmm.guess] : '',
      },
      ticker,
      bigPrints: bigPrints100.slice(),
      market: {
        price: mid,
        change24,
        changeUsd: stats && stats.open24 ? mid - stats.open24 : null,
        high24: stats?.high24,
        low24: stats?.low24,
        vol24: stats?.vol24,
        sessionTrades: btc.sessionTrades,
        sessionHigh: btc.sessionHigh,
        sessionLow: btc.sessionLow,
        matrix: { cols: HORIZONS.map((h) => h.key), rows: matrixRows, selected },
      },
      edge: {
        raw: ((b.ask * b.qb + b.bid * b.qa) / Math.max(1e-12, b.qb + b.qa) - mid) / mid * 1e4, // microprice − mid, bps
        book: lab1 ? ((mid - lab1.kalman.fair) / mid) * 1e4 : 0, // Kalman trend, bps
        crowd: bf10.imb, // flow imbalance last 10 s, −1..1
        spreadBps,
      },
      exit: { sigma60, sigmaTickBps: lab1 ? lab1.garch.sigmaBps : sigma60 / Math.sqrt(120), barrier, pTouchUp: pTouch, pTouchDown: pTouch },
      entangle: {
        syms: corrSyms,
        corr,
        bars: btc.candles.slice(-12).map((k) => k.v),
      },
      torus: {
        rate: rate10,
        buyShare: bf60.share,
        lambda: lab1 ? lab1.hawkes.lambda : 0,
        mu: lab1 ? lab1.hawkes.mu : 0,
        regime: lab1 ? ['CALM', 'ACTIVE', 'STRESS'][lab1.hmm.guess] : '—',
        spreadUsd,
        lastPrint: bigPrints.find((p) => p.sym === 'BTC') || null,
        imb10: bf10.imb,
        volume60: bf60.total,
        // drive the visual: flash rate from real trade rate, colour from real buy share
        edge: clamp(rate10 / 6, 0, 5),
        pUp: bf60.share,
      },
      scores,
      scoreHist: series.perThirty.map((v) => Math.max(4, (v / maxThirty) * 100)),
      scoreHistRaw: series.perThirty.slice(),
      scoreStrip: series.strip.length ? series.strip.slice() : [btcScore1m],
      quant: { candles: btc.candles.slice(-46), price: mid },
      river: {
        tick: tickCount,
        tradesPerSec: rate10,
        buysPerSec: btc.recent.filter((t) => now - t.t <= 10000 && t.side > 0).length / 10,
        sellsPerSec: btc.recent.filter((t) => now - t.t <= 10000 && t.side < 0).length / 10,
        bars: riverBars,
        meter,
        noise: lastSpreads.map((v) => (v / maxSpread) * 100),
        noiseMax: maxSpread,
        vol: series.tickVol.map((v) => Math.max(3, (v / maxTickVol) * 100)),
        buySharePct: bf60.share * 100,
        spreadUsd,
        spreadBps,
        volume60: bf60.total,
        mid,
      },
      log: events,
      tape: { tag: tape[0]?.px ?? mid, rows: tape },
    }

    return { desk, lab: labSnap }
  }

  return { seedCandles, onBook, onTrade, onStats, onFeedState, tick }
}
