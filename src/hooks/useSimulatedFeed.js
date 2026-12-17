import { useEffect, useState } from 'react'

/**
 * useSimulatedFeed — all fake data for the Trading System dashboard.
 *
 * Every number, price, trade, log line and score in the page comes from here.
 * The shape returned by this hook is the shape a real API/WebSocket client
 * should produce: swap the timers below for fetch/socket calls that update the
 * same slices and the panels need no change.
 */

/* ---------- helpers ---------- */

function rand(min, max) {
  return min + Math.random() * (max - min)
}
function randInt(min, max) {
  return Math.floor(rand(min, max + 1))
}
function pick(list) {
  return list[Math.floor(Math.random() * list.length)]
}
function clamp(v, min, max) {
  return Math.min(max, Math.max(min, v))
}
function round(v, digits = 2) {
  const m = 10 ** digits
  return Math.round(v * m) / m
}
function uid() {
  return `${Date.now()}-${Math.random().toString(36).slice(2, 7)}`
}
function fmtUtc(date) {
  return date.toISOString().slice(11, 19)
}
function fmtUtcMs(date) {
  return date.toISOString().slice(11, 23)
}

/* ---------- static pools ---------- */

const MARKETS = ['BTC-UP-5M', 'BTC-DN-5M', 'ETH-UP-5M', 'ETH-DN-5M', 'SOL-UP-5M', 'SOL-DN-5M', 'XRP-UP-5M', 'XRP-DN-5M']

const REASONS = [
  'GUARD · DEPTH < SIZE',
  'BOOK -1.6¢ VS 3.2¢',
  'DEPTH -0.9¢ · 2.4¢',
  'GUARD · SPREAD 5¢',
  'NEAR + VALVE',
  'RISK SIZE',
  'RISK SIZE 3.6',
  'COOLDOWN 2.4S',
  'SPREAD ≥ 3¢',
  'VALVE OPEN',
]

const SIDES = ['NO FILL · 0.4.0', 'BID 42', 'ASK 47', 'NO FILL · 0.6', 'BID 45', 'ASK 40', 'NO FILL · 0.8', 'BID 51']

const TICKER_WALLETS = ['CROUCHPREDICTIONS', 'POLYWHALE', 'SWARM DESK', 'WALLET 0x9F2A', '5M SCALPER', 'DESK 04']

/* ---------- generators ---------- */

function makeTickerItem() {
  const up = Math.random() > 0.3
  const shares = randInt(900, 9000)
  const price = rand(14, 62).toFixed(1)
  const gain = randInt(400, 7000)
  const pct = randInt(40, 420)
  return {
    id: uid(),
    who: pick(TICKER_WALLETS),
    text: `OCT ${randInt(9, 20)} · ${randInt(1, 12)}:${pick(['05', '15', '30', '45'])} ${pick(['AM', 'PM'])} · ${up ? 'UP' : 'DOWN'} ${shares.toLocaleString('en-US')} SH @ ${price}¢`,
    gain: `+$${gain.toLocaleString('en-US')}`,
    pct: `+${pct}%`,
    up,
  }
}

const LOG_TEMPLATES = [
  (sym) => ({
    tag: 'DEC',
    tone: 'cyan',
    sym,
    parts: [
      { t: 'EDGE ' },
      { t: `+${rand(0.6, 3.4).toFixed(1)}¢`, c: 'green' },
      { t: ` SIZE ${rand(0.8, 5.6).toFixed(1)}% · BOOK ${rand(0.44, 0.62).toFixed(2)} · SWARM ${rand(0.4, 0.7).toFixed(2)}` },
    ],
  }),
  (sym) => ({
    tag: 'FILL',
    tone: 'green',
    sym,
    parts: [
      { t: `${pick(['BUY', 'SELL'])} ${rand(0.1, 1.8).toFixed(2)} @ ${rand(0.2, 0.7).toFixed(2)} · ` },
      { t: `+$${rand(3, 48).toFixed(2)}`, c: 'green' },
      { t: ` · ${pick(['1/4 KELLY', '1/8 KELLY', 'TIF IOK'])}` },
    ],
  }),
  (sym) => ({
    tag: 'GUARD',
    tone: 'amber',
    sym,
    parts: [
      { t: `GUARD VETO · ${pick(['SPREAD 5¢', 'DEPTH < SIZE', 'RISK CAP'])} · ` },
      { t: pick(['SKIP', 'COOLDOWN']), c: 'red' },
      { t: ` · ${rand(0.6, 3).toFixed(1)}S` },
    ],
  }),
  (sym) => ({
    tag: 'SWARM',
    tone: 'cyan',
    sym,
    parts: [{ t: `REFIT TREE · N = 2,000 · P(UP) ${rand(0.3, 0.72).toFixed(3)}` }],
  }),
  (sym) => ({
    tag: 'EXIT',
    tone: 'red',
    sym,
    parts: [
      { t: `${pick(['BARRIER TOUCH', 'STOP LOCKED', 'TRAIL HIT'])} · ` },
      { t: `-${rand(1.2, 6.2).toFixed(1)}%`, c: 'red' },
      { t: ' · KILL SWITCH' },
    ],
  }),
  (sym) => ({
    tag: 'TX',
    tone: 'cyan',
    sym: pick(['PENDING', 'FILLED', 'SENT']),
    parts: [
      {
        t: `GAS ${rand(0.01, 0.05).toFixed(2)}¢ · BLOCK ${(21904100 + randInt(0, 2000)).toLocaleString('en-US')} · LATENCY ${randInt(18, 90)} MS`,
      },
    ],
  }),
]

function makeLog() {
  const sym = pick(MARKETS)
  return { id: uid(), time: fmtUtcMs(new Date()), fresh: true, ...pick(LOG_TEMPLATES)(sym) }
}

function makeTradeRow(price) {
  return {
    id: uid(),
    px: round(price + rand(-14, 14), 1),
    sz: round(rand(0.05, 1.4), 3),
    side: Math.random() > 0.5 ? 'BUY' : 'SELL',
    fresh: true,
  }
}

/* ---------- initial state (same values as the static step 1 page) ---------- */

const INITIAL_TICKER = [
  { id: 't1', who: 'CROUCHPREDICTIONS', text: 'OCT 18 · 11:45 AM · UP 5,567.8 SH @ 22.6¢', gain: '+$2,428.83', pct: '+381%', up: true },
  { id: 't2', who: 'CROUCHPREDICTIONS', text: 'AUG 13 · 8:15 PM · DOWN 2,708.0 SH @ 24.1¢', gain: '+$1,930.20', pct: '+264%', up: true },
  { id: 't3', who: 'WALLET', text: 'ALL-TIME PNL · 37,713 DEPOSITS · 1,511.51 POS', gain: '+$241,778.12', pct: '+64%', up: true },
  { id: 't4', who: 'SWARM', text: '4,096 AGENTS · SEVEN SEEDS · BTC 5M', gain: 'P(UP) 0.610', pct: 'LIVE', up: true },
  { id: 't5', who: 'POLYWHALE', text: 'OCT 17 · 3:40 PM · UP 1,940.0 SH @ 31.2¢', gain: '+$884.10', pct: '+142%', up: true },
  { id: 't6', who: 'DESK 04', text: 'GUARD VETO · SPREAD 5¢ · SKIP SOL-UP-5M', gain: '+$0.00', pct: 'SKIP', up: false },
]

const INITIAL_SCORES = [
  { id: 's0', score: 34, main: 'SKIP XRP-UP-5M', reason: 'GUARD · DEPTH < SIZE', side: 'NO FILL · 0.4.0', pnl: -0.64, pos: 46, spark: [20, 30, 24, 38, 34, 28, 44], color: '#f5a524', tone: 'amber' },
  { id: 's1', score: 40, main: 'SKIP SOL-DN-5M', reason: 'BOOK -1.6¢ VS 3.2¢', side: 'BID 42', pnl: -2.14, pos: 62, spark: [40, 36, 44, 38, 42, 34, 30], color: '#f5a524', tone: 'amber' },
  { id: 's2', score: 47, main: 'SKIP ETH-DN-5M', reason: 'DEPTH -0.9¢ · 2.4¢', side: 'ASK 47', pnl: -0.34, pos: 58, spark: [30, 34, 32, 40, 42, 36, 38], color: '#4aa3ff', tone: 'amber' },
  { id: 's3', score: 32, main: 'SKIP SOL-UP-5M', reason: 'GUARD · SPREAD 5¢', side: 'NO FILL · 0.6', pnl: -1.82, pos: 40, spark: [28, 26, 34, 30, 24, 26, 22], color: '#ff3b5c', tone: 'red' },
  { id: 's4', score: 41, main: 'SKIP SOL-DN-5M', reason: 'NEAR + VALVE', side: 'BID 45', pnl: -1.24, pos: 52, spark: [36, 40, 34, 42, 38, 46, 44], color: '#f5a524', tone: 'amber' },
  { id: 's5', score: 40, main: 'SKIP SOL-DN-5M', reason: 'RISK SIZE', side: 'ASK 40', pnl: -1.64, pos: 48, spark: [24, 30, 28, 36, 32, 34, 30], color: '#f5a524', tone: 'amber' },
  { id: 's6', score: 12, main: 'SKIP BTC-DN-5M', reason: 'RISK SIZE 3.6', side: 'NO FILL · 0.8', pnl: -2.82, pos: 34, spark: [46, 42, 38, 34, 30, 26, 20], color: '#ff3b5c', tone: 'red' },
  { id: 's7', score: 43, main: 'SKIP XRP-DN-5M', reason: 'RISK SIZE', side: 'BID 51', pnl: -0.96, pos: 56, spark: [34, 38, 36, 44, 40, 48, 46], color: '#f5a524', tone: 'amber' },
]

const INITIAL_LOG = [
  { id: 'l1', time: '21:19:56.412', tag: 'DEC', tone: 'cyan', sym: 'BTC-UP-5M', parts: [{ t: 'EDGE ' }, { t: '+2.4¢', c: 'green' }, { t: ' SIZE 4.8% · BOOK 0.54 · SWARM 0.61' }] },
  { id: 'l2', time: '21:19:56.118', tag: 'FILL', tone: 'green', sym: 'ETH-DN-5M', parts: [{ t: 'BUY 0.42 @ 0.54 · ' }, { t: '+$18.24', c: 'green' }, { t: ' · 1/4 KELLY' }] },
  { id: 'l3', time: '21:19:55.870', tag: 'GUARD', tone: 'amber', sym: 'SOL-UP-5M', parts: [{ t: 'SPREAD 5¢ > 3¢ · ' }, { t: 'SKIP', c: 'red' }, { t: ' · RISK SIZE 2.1%' }] },
  { id: 'l4', time: '21:19:55.622', tag: 'SWARM', tone: 'cyan', sym: 'BTC-UP-5M', parts: [{ t: 'REFIT TREE · N = 2,000 · P(UP) 0.610' }] },
  { id: 'l5', time: '21:19:55.401', tag: 'EXIT', tone: 'red', sym: 'XRP-DN-5M', parts: [{ t: 'BARRIER TOUCH · ' }, { t: '-5.3%', c: 'red' }, { t: ' · KILL SWITCH' }] },
  { id: 'l6', time: '21:19:55.204', tag: 'DEC', tone: 'cyan', sym: 'SOL-DN-5M', parts: [{ t: 'EDGE ' }, { t: '+1.9¢', c: 'green' }, { t: ' SIZE 3.4% · BOOK 0.47 · SWARM 0.52' }] },
  { id: 'l7', time: '21:19:54.980', tag: 'FILL', tone: 'green', sym: 'XRP-UP-5M', parts: [{ t: 'SELL 1,200 @ 0.26 · ' }, { t: '+$6.40', c: 'green' }, { t: ' · TIF IOK' }] },
  { id: 'l8', time: '21:19:54.731', tag: 'TX', tone: 'cyan', sym: 'PENDING', parts: [{ t: 'GAS 0.02¢ · BLOCK 21,904,118 · LATENCY 41 MS' }] },
  { id: 'l9', time: '21:19:54.505', tag: 'GUARD', tone: 'amber', sym: 'ETH-DN-5M', parts: [{ t: 'DEPTH < SIZE · ' }, { t: 'COOLDOWN', c: 'red' }, { t: ' 4.2S' }] },
  { id: 'l10', time: '21:19:54.280', tag: 'SWARM', tone: 'cyan', sym: 'BTC-DN-5M', parts: [{ t: 'AGENTS 4,096 · SEED 3 · P(UP) 0.392' }] },
  { id: 'l11', time: '21:19:54.062', tag: 'EXIT', tone: 'red', sym: 'SOL-DN-5M', parts: [{ t: 'TRAIL 0.94 · ' }, { t: 'STOP LOCKED', c: 'red' }, { t: ' · SIZE 2.0%' }] },
  { id: 'l12', time: '21:19:53.844', tag: 'DEC', tone: 'cyan', sym: 'BTC-UP-5M', parts: [{ t: 'ENTER ASK 0.56 · TARGET 0.78 · STOP 0.42' }] },
]

const INITIAL_TAPE = [
  { id: 'p1', px: 60942.4, sz: 0.42, side: 'BUY' },
  { id: 'p2', px: 60938.1, sz: 0.115, side: 'BUY' },
  { id: 'p3', px: 60931.8, sz: 1.24, side: 'SELL' },
  { id: 'p4', px: 60927.2, sz: 0.308, side: 'BUY' },
  { id: 'p5', px: 60921.6, sz: 0.64, side: 'SELL' },
  { id: 'p6', px: 60918.0, sz: 0.275, side: 'BUY' },
  { id: 'p7', px: 60914.3, sz: 0.89, side: 'SELL' },
  { id: 'p8', px: 60909.7, sz: 0.16, side: 'BUY' },
  { id: 'p9', px: 60903.5, sz: 0.512, side: 'SELL' },
  { id: 'p10', px: 60898.2, sz: 0.204, side: 'BUY' },
]

const INITIAL_RIVER_BARS = [
  { h: 64, tip: 6, amber: 12, mid: 22 },
  { h: 78, tip: 9, amber: 14, mid: 24 },
  { h: 58, tip: 8, amber: 10, mid: 20 },
  { h: 70, tip: 12, amber: 16, mid: 26 },
  { h: 86, tip: 10, amber: 18, mid: 28 },
  { h: 66, tip: 7, amber: 12, mid: 22 },
  { h: 74, tip: 11, amber: 15, mid: 24 },
  { h: 62, tip: 8, amber: 12, mid: 20 },
  { h: 80, tip: 14, amber: 18, mid: 26 },
  { h: 70, tip: 9, amber: 13, mid: 22 },
  { h: 56, tip: 6, amber: 10, mid: 18 },
  { h: 72, tip: 10, amber: 14, mid: 24 },
  { h: 84, tip: 12, amber: 16, mid: 28 },
  { h: 68, tip: 8, amber: 12, mid: 22 },
  { h: 76, tip: 10, amber: 15, mid: 24 },
  { h: 60, tip: 7, amber: 11, mid: 20 },
  { h: 70, tip: 9, amber: 13, mid: 22 },
  { h: 52, tip: 5, amber: 9, mid: 18 },
]

function makeInitialFeed() {
  return {
    clock: fmtUtc(new Date()),
    header: { btc: 60914.2, fills: 626, avgEdge: 2.7, swarmPUp: 0.61, winner: '—', killSw: '—', killActive: false },
    ticker: INITIAL_TICKER,
    wallet: { pnl: 241778.12, last3: 41473, bankroll: 2799.93, deposits: 37713, positions: 1511.51 },
    matrix: {
      rows: [
        { sym: 'BTC', cells: [-42, -18, 6, 19, 31, 44] },
        { sym: 'ETH', cells: [-35, -12, 8, 24, 38, 52] },
        { sym: 'SOL', cells: [-48, -22, 3, 16, 28, 39] },
        { sym: 'XRP', cells: [-28, -9, 12, 27, 41, 58] },
      ],
      selected: [
        [0, 1],
        [1, 3],
        [2, 4],
        [3, 2],
      ],
    },
    edge: { raw: -0.6, book: -0.4, crowd: 0, remaining: 622.7 },
    exit: { pUp: 0.33, pDown: 0.67, exitPct: 64 },
    entangle: { orders: 15, wallets: 132, bars: [10, 26, 16, 34, 22, 40, 18, 30, 14, 24, 12, 20] },
    torus: {
      open: 100.5,
      pUp: 0.61,
      agents: 4096,
      signalMarket: 'SOL 5M',
      edge: 2.4,
      t: 'T-0.01',
      take: 0.54,
      ask: 0.56,
      queue: 8096,
      queuedPct: 72,
      placed: 2,
      depth: 512,
    },
    scores: INITIAL_SCORES,
    scoreHist: [30, 55, 82, 100, 70, 48, 26, 18, 12, 8],
    scoreStrip: [38, 46, 42, 54, 48, 62, 56, 70, 64, 58, 66, 60],
    quant: { price: 60914 },
    river: {
      tick: 1206819,
      paperPerS: 8640,
      takePerS: 12,
      hits: 2.0,
      bars: INITIAL_RIVER_BARS,
      meter: [38, 52, 44, 66, 58, 72, 80, 70, 88, 76, 84, 68],
      vol: [14, 30, 22, 48, 18, 36, 26, 58, 40, 24, 62, 34, 50, 20, 44, 30, 68, 38, 28, 54, 42, 60, 32, 46, 22, 36, 52, 30, 40, 24],
      noise: [60, 48, 66, 40, 58, 30, 52, 36, 64, 44, 70, 34, 56, 42, 62, 28, 54, 38, 66, 46, 58, 32, 50, 40],
      pressure: 199,
      spread: '4¢ · 1.42×',
      volTotal: 2764,
      mid: 103.6,
    },
    log: INITIAL_LOG,
    tape: { tag: 60942, rows: INITIAL_TAPE },
  }
}

/* ---------- hook ---------- */

export function useSimulatedFeed() {
  const [feed, setFeed] = useState(makeInitialFeed)

  // Fast tape: agent log every 300 ms, trade tape every ~550 ms.
  useEffect(() => {
    const timer = setInterval(() => {
      setFeed((prev) => {
        const log = [makeLog(), ...prev.log.map((l) => (l.fresh ? { ...l, fresh: false } : l))].slice(0, 12)
        const addTrade = Math.random() < 0.55
        const tape = addTrade
          ? {
              tag: prev.tape.tag,
              rows: [
                makeTradeRow(prev.header.btc),
                ...prev.tape.rows.map((r) => (r.fresh ? { ...r, fresh: false } : r)),
              ].slice(0, 10),
            }
          : prev.tape
        return { ...prev, log, tape }
      })
    }, 300)
    return () => clearInterval(timer)
  }, [])

  // Market tick every 500 ms: prices, header stats, matrix, rails, ladder extras, river bars.
  useEffect(() => {
    const timer = setInterval(() => {
      setFeed((prev) => {
        const h = prev.header
        const btc = clamp(h.btc + rand(-7, 7), 60500, 61350)
        const fills = h.fills + (Math.random() < 0.35 ? 1 : 0)
        const avgEdge = clamp(h.avgEdge + rand(-0.15, 0.15), 0.4, 4.8)
        const swarmPUp = clamp(h.swarmPUp + rand(-0.012, 0.012), 0.35, 0.75)
        let winner = h.winner
        if (winner === '—') {
          if (Math.random() < 0.05) winner = pick(['BTC', 'ETH', 'SOL'])
        } else if (Math.random() < 0.3) {
          winner = '—'
        }
        const killActive = h.killActive ? Math.random() < 0.5 : Math.random() < 0.04
        const killSw = killActive ? 'ON' : '—'

        const matRows = prev.matrix.rows.map((row) => ({
          ...row,
          cells: row.cells.map((v) => clamp(v + randInt(-4, 4), -60, 60)),
        }))
        let selected = prev.matrix.selected
        if (Math.random() < 0.5) {
          const i = randInt(0, selected.length - 1)
          selected = selected.map((pos, idx) => (idx === i ? [randInt(0, matRows.length - 1), randInt(0, 5)] : pos))
        }

        const pUp = round(clamp(prev.exit.pUp + rand(-0.02, 0.02), 0.2, 0.8), 2)

        const t = prev.torus
        const torus = {
          ...t,
          open: round(clamp(t.open + rand(-0.4, 0.4), 98, 103), 1),
          pUp: round(clamp(t.pUp + rand(-0.012, 0.012), 0.35, 0.75), 3),
          edge: round(clamp(t.edge + rand(-0.25, 0.25), 0.4, 4.8), 1),
          take: round(clamp(t.take + rand(-0.01, 0.01), 0.3, 0.7), 2),
          ask: round(clamp(t.ask + rand(-0.01, 0.01), 0.32, 0.74), 2),
          queue: clamp(t.queue + randInt(-45, 45), 7000, 9200),
          placed: randInt(1, 3),
          signalMarket: Math.random() < 0.06 ? pick(['SOL 5M', 'BTC 5M', 'ETH 5M', 'XRP 5M']) : t.signalMarket,
        }

        const r = prev.river
        const river = {
          ...r,
          tick: r.tick + randInt(1, 6),
          paperPerS: clamp(r.paperPerS + randInt(-140, 140), 7600, 9800),
          takePerS: clamp(r.takePerS + randInt(-2, 2), 4, 24),
          hits: round(clamp(r.hits + rand(-0.1, 0.1), 1.2, 3.2), 1),
          bars: r.bars.map((b) => ({
            h: clamp(b.h + randInt(-7, 7), 46, 92),
            tip: clamp(b.tip + randInt(-2, 2), 4, 14),
            amber: clamp(b.amber + randInt(-2, 2), 8, 18),
            mid: clamp(b.mid + randInt(-3, 3), 16, 28),
          })),
          meter: r.meter.map((v) => clamp(v + randInt(-10, 10), 22, 96)),
          vol: [...r.vol.slice(1), randInt(10, 70)],
          noise: [...r.noise.slice(1), rand(18, 82)],
          pressure: clamp(r.pressure + randInt(-14, 14), 120, 270),
          spread: `${randInt(3, 5)}¢ · ${(1.2 + rand(-0.12, 0.2)).toFixed(2)}×`,
          volTotal: clamp(r.volTotal + randInt(-40, 40), 2400, 3200),
          mid: round(clamp(r.mid + rand(-0.3, 0.3), 101, 106), 1),
        }

        const ticker = Math.random() < 0.16 ? [...prev.ticker.slice(1), makeTickerItem()] : prev.ticker

        return {
          ...prev,
          clock: fmtUtc(new Date()),
          header: { btc, fills, avgEdge, swarmPUp, winner, killSw, killActive },
          ticker,
          wallet: {
            ...prev.wallet,
            pnl: round(prev.wallet.pnl + rand(-160, 220), 2),
            last3: Math.round(prev.wallet.last3 + rand(-120, 160)),
            bankroll: round(clamp(prev.wallet.bankroll + rand(-3, 3), 2400, 3200), 2),
            positions: round(clamp(prev.wallet.positions + rand(-12, 12), 1200, 1900), 2),
          },
          matrix: { rows: matRows, selected },
          edge: {
            raw: round(clamp(prev.edge.raw + rand(-0.08, 0.08), -2.5, 1.5), 2),
            book: round(clamp(prev.edge.book + rand(-0.06, 0.06), -2, 1), 2),
            crowd: round(clamp(prev.edge.crowd + rand(-0.001, 0.001), 0, 0.01), 3),
            remaining: round(clamp(prev.edge.remaining + rand(-12, 12), 500, 760), 1),
          },
          exit: { pUp, pDown: round(1 - pUp, 2), exitPct: round(clamp(prev.exit.exitPct + rand(-3, 3), 40, 92), 0) },
          entangle: {
            orders: clamp(prev.entangle.orders + randInt(-1, 1), 8, 28),
            wallets: clamp(prev.entangle.wallets + randInt(-3, 3), 110, 160),
            bars: prev.entangle.bars.map((v) => clamp(v + randInt(-4, 4), 6, 40)),
          },
          torus,
          quant: { price: round(btc, 1) },
          river,
          tape: {
            tag: round(btc + rand(-3, 3), 1),
            rows: prev.tape.rows,
          },
        }
      })
    }, 500)
    return () => clearInterval(timer)
  }, [])

  // Score ladder every 1200 ms: scores, reasons, P/L, sparklines, re-sorting.
  useEffect(() => {
    const timer = setInterval(() => {
      setFeed((prev) => {
        let scores = prev.scores.map((row) => {
          const score = clamp(row.score + randInt(-7, 7), 8, 99)
          const pnl = round(clamp(row.pnl + rand(-0.3, 0.3), -3.4, 0.9), 2)
          const pos = clamp(row.pos + randInt(-8, 8), 10, 90)
          const spark = [...row.spark.slice(1), clamp(row.spark[row.spark.length - 1] + randInt(-12, 12), 10, 95)]
          const reason = Math.random() < 0.18 ? pick(REASONS) : row.reason
          const side = Math.random() < 0.18 ? pick(SIDES) : row.side
          const tone = score <= 32 ? 'red' : score >= 90 ? 'green' : 'amber'
          const color = tone === 'red' ? '#ff3b5c' : tone === 'green' ? '#34e89e' : '#f5a524'
          return { ...row, score, pnl, pos, spark, reason, side, tone, color }
        })

        const roll = Math.random()
        if (roll < 0.35) {
          const a = randInt(0, scores.length - 1)
          const b = randInt(0, scores.length - 1)
          if (a !== b) {
            scores = [...scores]
            const tmp = scores[a]
            scores[a] = scores[b]
            scores[b] = tmp
          }
        } else if (roll < 0.7) {
          scores = [...scores].sort((x, y) => y.score - x.score)
        }

        return {
          ...prev,
          scores,
          scoreHist: prev.scoreHist.map((v) => clamp(v + randInt(-12, 12), 6, 100)),
          scoreStrip: [...prev.scoreStrip.slice(1), clamp(prev.scoreStrip[prev.scoreStrip.length - 1] + randInt(-10, 10), 20, 92)],
        }
      })
    }, 1200)
    return () => clearInterval(timer)
  }, [])

  return feed
}
