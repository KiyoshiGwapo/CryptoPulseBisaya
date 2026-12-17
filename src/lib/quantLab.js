/**
 * Quant Lab engine: ten quant models that update on the live BTC-USD feed
 * (src/lib/btcStream.js). Every 500 ms the hook hands in one observation:
 * the current top of book and the real trades since the last tick.
 *
 * No market data here is simulated. Monte Carlo simulates possible *future*
 * paths (that is the model itself). Avellaneda-Stoikov and Almgren-Chriss are
 * paper strategies: they never send orders; their fills and costs are worked
 * out from the real trades and prices.
 */

export const TICK_MS = 500
const DT = TICK_MS / 1000 // seconds per tick
const HIST = 120 // points kept for sparklines (60 s)

export const REGIMES = ['CALM', 'ACTIVE', 'STRESS']

/* ---------- model parameters ---------- */
// 2 · GARCH(1,1) with variance targeting: ω = (1 − α − β)·long-run variance
const G_ALPHA = 0.08
const G_BETA = 0.9
const LONG_VAR_DECAY = 0.999 // EWMA of r², half-life ≈ 6 minutes
// 3 · HMM: regime volatility as multiples of the long-run sd
const HMM_MULT = [0.6, 1.4, 3.2]
const HMM_TRANS = [
  [0.985, 0.013, 0.002],
  [0.02, 0.96, 0.02],
  [0.01, 0.04, 0.95],
]
// 4 · Hawkes: fixed decay and branching ratio, μ set so the mean rate matches the real trade rate
const H_BETA = 2
const H_BRANCH = 0.6
const H_ALPHA = H_BRANCH * H_BETA
const RATE_DECAY = 0.996 // EWMA of trades/s, half-life ≈ 1.5 minutes
// 5 · Bayesian edge
const BAYES_WINDOW = 600
const BAYES_PRIOR_SD = 1 // bps
// 1 · Monte Carlo
const MC_PATHS = 2000
const MC_HORIZON = 120 // ticks = 60 s
const MC_EVERY = 4
const MC_NOTIONAL = 100000
// 7 / 8 · rolling regressions
const REG_WINDOW = 240 // 2 minutes
// 9 · Avellaneda-Stoikov (paper)
const AS_GAMMA = 1e-4
const AS_K = 2 // fill intensity decay per $ of distance from mid
const AS_T = 60
const AS_LOT = 0.01 // BTC per paper fill
// 10 · Almgren-Chriss (paper)
const AC_X = 1 // BTC to sell
const AC_T = 120
const AC_RISK = 2e-4
const AC_ETA = 0.7
// validation
const GARCH_CHECK_WINDOW = 1000

/* ---------- helpers ---------- */
function randn() {
  let u = 0
  let v = 0
  while (u === 0) u = Math.random()
  while (v === 0) v = Math.random()
  return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v)
}

function push(arr, v, n = HIST) {
  arr.push(v)
  if (arr.length > n) arr.shift()
}

/** Standard normal CDF (Abramowitz-Stegun erf approximation). */
export function normCdf(x) {
  const z = Math.abs(x) / Math.SQRT2
  const t = 1 / (1 + 0.3275911 * z)
  const poly = ((((1.061405429 * t - 1.453152027) * t + 1.421413741) * t - 0.284496736) * t + 0.254829592) * t
  const erf = 1 - poly * Math.exp(-z * z)
  return x >= 0 ? 0.5 * (1 + erf) : 0.5 * (1 - erf)
}

function normPdf(x, sd) {
  return Math.exp(-0.5 * (x / sd) * (x / sd)) / (sd * Math.sqrt(2 * Math.PI))
}

/** OLS with intercept: slope and R². */
export function ols(xs, ys) {
  const n = xs.length
  if (n < 20) return { beta: 0, r2: 0 }
  let mx = 0
  let my = 0
  for (let i = 0; i < n; i++) {
    mx += xs[i]
    my += ys[i]
  }
  mx /= n
  my /= n
  let sxx = 0
  let sxy = 0
  let syy = 0
  for (let i = 0; i < n; i++) {
    const dx = xs[i] - mx
    const dy = ys[i] - my
    sxx += dx * dx
    sxy += dx * dy
    syy += dy * dy
  }
  if (sxx <= 0 || syy <= 0) return { beta: 0, r2: 0 }
  return { beta: sxy / sxx, r2: (sxy * sxy) / (sxx * syy) }
}

/* ================================================================== */
/* 1 · Monte Carlo expected shortfall: ES97.5 = mean of worst 2.5%     */
/* ================================================================== */
export function monteCarloES(sigma2, omega, { paths = MC_PATHS, horizon = MC_HORIZON, notional = MC_NOTIONAL } = {}) {
  const losses = new Float64Array(paths)
  for (let p = 0; p < paths; p++) {
    let s2 = sigma2
    let cum = 0
    for (let h = 0; h < horizon; h++) {
      const eps = Math.sqrt(s2) * randn()
      cum += eps
      s2 = omega + G_ALPHA * eps * eps + G_BETA * s2
    }
    losses[p] = -notional * (Math.exp(cum) - 1)
  }
  losses.sort()
  const tail = Math.max(1, Math.round(paths * 0.025))
  let sum = 0
  for (let i = paths - tail; i < paths; i++) sum += losses[i]
  const es = sum / tail
  const var975 = losses[paths - tail]
  const lo = losses[0]
  const hi = losses[paths - 1]
  const bins = new Array(24).fill(0)
  const span = hi - lo || 1
  for (let i = 0; i < paths; i++) bins[Math.min(23, Math.floor(((losses[i] - lo) / span) * 24))]++
  const varBin = Math.min(23, Math.floor(((var975 - lo) / span) * 24))
  return { es, var975, bins, varBin, paths }
}

/* ================================================================== */
/* 3 · HMM forward step: a_t(j) = b_j(r_t) Σ_i a_{t-1}(i) a_ij         */
/* ================================================================== */
export function hmmForward(prev, r, sds) {
  const next = [0, 0, 0]
  let total = 0
  for (let j = 0; j < 3; j++) {
    let s = 0
    for (let i = 0; i < 3; i++) s += prev[i] * HMM_TRANS[i][j]
    next[j] = normPdf(r, sds[j]) * s
    total += next[j]
  }
  if (!(total > 0) || !Number.isFinite(total)) return [1 / 3, 1 / 3, 1 / 3]
  return next.map((v) => v / total)
}

/* ================================================================== */
/* 10 · Almgren-Chriss: x(t) = X sinh(κ(T−t)) / sinh(κT)                */
/* ================================================================== */
export function acRemaining(X, kappa, T, t) {
  if (kappa * T < 1e-6) return X * (1 - t / T)
  return (X * Math.sinh(kappa * (T - t))) / Math.sinh(kappa * T)
}

/* ================================================================== */
/* Engine                                                              */
/* ================================================================== */
export function createQuantLab() {
  const s = {
    tick: 0,
    prev: null, // previous observation { mid, bid, ask, qb, qa }
    longVar: 0,
    sumR2: 0,
    // 2 GARCH
    sigma2: 0,
    garchPred: [],
    garchReal: [],
    // 3 HMM
    hmm: [0.6, 0.3, 0.1],
    hmmStress: [],
    // 4 Hawkes
    hawkesEx: 0,
    hawkesT: 0,
    rate: 0,
    // 5 Bayes
    bayesObs: [],
    bayesVar: 1,
    lastSignal: 0,
    // 6 Kalman
    kf: 0,
    kfP: 0,
    kfGain: 0,
    kfInnov: 0,
    dMid: [],
    dKf: [],
    // 7 / 8
    flowX: [],
    flowY: [],
    ofiX: [],
    ofiY: [],
    // 1 MC
    mc: null,
    varQueue: [],
    varBreaches: 0,
    varChecks: 0,
    // 9 AS
    asT0: 0,
    asQ: 0,
    asCash: 0,
    asBid: 0,
    asAsk: 0,
    asRes: 0,
    asFills: 0,
    // 10 AC
    acStart: 0,
    acKappa: 0,
    acDone: 0,
    acArrival: 0,
    acProceeds: 0,
    acOrders: 0,
    h: { mid: [], kf: [], sigma: [], hawkes: [], edge: [], edgeLo: [], edgeHi: [], kyle: [], ofi: [], asQ: [] },
  }

  /**
   * obs: { bid, ask, qb, qa, trades: [{ price, size, side, t(ms) }], now(ms) }
   * Returns a snapshot for the UI, or null while the first observation is stored.
   */
  function step(obs) {
    const mid = (obs.bid + obs.ask) / 2
    const nowSec = obs.now / 1000

    if (!s.prev) {
      s.prev = { mid, bid: obs.bid, ask: obs.ask, qb: obs.qb, qa: obs.qa }
      s.kf = mid
      s.hawkesT = nowSec
      s.asRes = mid
      return null
    }
    s.tick++
    const prev = s.prev
    const r = Math.log(mid / prev.mid)
    const dP = mid - prev.mid

    /* ---- long-run variance (variance targeting) ---- */
    s.sumR2 += r * r
    const floorVar = 1e-12
    if (s.tick <= 120) s.longVar = Math.max(floorVar, s.sumR2 / s.tick)
    else s.longVar = Math.max(floorVar, LONG_VAR_DECAY * s.longVar + (1 - LONG_VAR_DECAY) * r * r)
    const omega = (1 - G_ALPHA - G_BETA) * s.longVar
    if (!s.sigma2) s.sigma2 = s.longVar

    /* ---- 2 · GARCH(1,1) ---- */
    push(s.garchPred, s.sigma2, GARCH_CHECK_WINDOW) // forecast made before seeing r
    push(s.garchReal, r * r, GARCH_CHECK_WINDOW)
    s.sigma2 = omega + G_ALPHA * r * r + G_BETA * s.sigma2
    const sigma = Math.sqrt(s.sigma2)

    /* ---- 3 · HMM forward ---- */
    const base = Math.sqrt(s.longVar)
    s.hmm = hmmForward(s.hmm, r, HMM_MULT.map((m) => m * base))
    const guess = s.hmm.indexOf(Math.max(...s.hmm))
    push(s.hmmStress, guess === 2 ? 1 : 0, 600)

    /* ---- 4 · Hawkes: λ(t) = μ + Σ α e^{−β(t−t_i)} on real trade times ---- */
    const trades = obs.trades
    let lastT = s.hawkesT
    let ex = s.hawkesEx
    for (const tr of trades) {
      const t = Math.max(lastT, tr.t / 1000)
      ex = ex * Math.exp(-H_BETA * (t - lastT)) + H_ALPHA
      lastT = t
    }
    ex *= Math.exp(-H_BETA * Math.max(0, nowSec - lastT))
    s.hawkesEx = ex
    s.hawkesT = nowSec
    const tradeRate = trades.length / DT
    s.rate = s.tick === 1 ? tradeRate : RATE_DECAY * s.rate + (1 - RATE_DECAY) * tradeRate
    const mu = (1 - H_BRANCH) * s.rate
    const lambda = mu + ex

    /* ---- 7 · Kyle: ΔP = λ(X + U); real signed trade volume ---- */
    let netFlow = 0
    let volume = 0
    for (const tr of trades) {
      netFlow += tr.side * tr.size
      volume += tr.size
    }
    push(s.flowX, netFlow, REG_WINDOW)
    push(s.flowY, dP, REG_WINDOW)
    const kyle = ols(s.flowX, s.flowY)

    /* ---- 8 · OFI (Cont, Kukanov, Stoikov) on the real top of book ---- */
    const eBid = (obs.bid >= prev.bid ? obs.qb : 0) - (obs.bid <= prev.bid ? prev.qb : 0)
    const eAsk = (obs.ask <= prev.ask ? obs.qa : 0) - (obs.ask >= prev.ask ? prev.qa : 0)
    const ofi = eBid - eAsk
    push(s.ofiX, ofi, REG_WINDOW)
    push(s.ofiY, dP, REG_WINDOW)
    const ofiFit = ols(s.ofiX, s.ofiY)

    /* ---- 5 · Bayesian edge of the Kalman trend signal ---- */
    if (s.lastSignal !== 0) {
      const d = (s.lastSignal * dP * 1e4) / prev.mid
      push(s.bayesObs, d, BAYES_WINDOW)
      s.bayesVar = 0.99 * s.bayesVar + 0.01 * d * d
    }

    /* ---- 6 · Kalman: θ̂_t = θ̂_{t-1} + K_t e_t ---- */
    const v = s.sigma2 * mid * mid
    const q = 0.25 * v
    const rNoise = Math.max(((obs.ask - obs.bid) / 2) ** 2, 0.5 * v)
    const pPred = s.kfP + q
    const prevKf = s.kf
    s.kfGain = pPred / (pPred + rNoise)
    s.kfInnov = mid - s.kf
    s.kf += s.kfGain * s.kfInnov
    s.kfP = (1 - s.kfGain) * pPred
    push(s.dMid, dP, 240)
    push(s.dKf, s.kf - prevKf, 240)
    s.lastSignal = Math.sign(mid - s.kf)

    const n = s.bayesObs.length
    const obsVar = Math.max(1e-6, s.bayesVar)
    let sum = 0
    for (let i = 0; i < n; i++) sum += s.bayesObs[i]
    const postPrec = 1 / (BAYES_PRIOR_SD * BAYES_PRIOR_SD) + n / obsVar
    const postMean = sum / obsVar / postPrec
    const postSd = Math.sqrt(1 / postPrec)
    const pEdge = normCdf(postMean / postSd)

    /* ---- 1 · Monte Carlo ES + real VaR backtest ---- */
    if (!s.mc || s.tick % MC_EVERY === 0) {
      s.mc = monteCarloES(s.sigma2, omega)
      if (s.tick > 120) s.varQueue.push({ due: s.tick + MC_HORIZON, price: mid, var975: s.mc.var975 })
    }
    while (s.varQueue.length && s.varQueue[0].due <= s.tick) {
      const p = s.varQueue.shift()
      const loss = -MC_NOTIONAL * (mid / p.price - 1)
      s.varChecks++
      if (loss > p.var975) s.varBreaches++
    }

    /* ---- 9 · Avellaneda-Stoikov (paper; fills from real trades) ---- */
    let tau = AS_T - (s.tick - s.asT0) * DT
    if (tau <= 0) {
      s.asT0 = s.tick
      tau = AS_T
    }
    const sig2Sec = (s.sigma2 * mid * mid) / DT // $² per second
    // our resting paper quotes from last tick fill if a real trade crossed them
    if (s.asBid) {
      for (const tr of trades) {
        if (tr.side < 0 && tr.price <= s.asBid) {
          s.asQ += AS_LOT
          s.asCash -= s.asBid * AS_LOT
          s.asFills++
          break
        }
      }
      for (const tr of trades) {
        if (tr.side > 0 && tr.price >= s.asAsk) {
          s.asQ -= AS_LOT
          s.asCash += s.asAsk * AS_LOT
          s.asFills++
          break
        }
      }
    }
    s.asRes = mid - s.asQ * AS_GAMMA * sig2Sec * tau // r = S − qγσ²(T−t)
    const spread = AS_GAMMA * sig2Sec * tau + (2 / AS_GAMMA) * Math.log(1 + AS_GAMMA / AS_K)
    s.asBid = s.asRes - spread / 2
    s.asAsk = s.asRes + spread / 2
    const asPnl = s.asCash + s.asQ * mid

    /* ---- 10 · Almgren-Chriss (paper; shortfall vs real arrival price) ---- */
    let acT = (s.tick - s.acStart) * DT
    if (acT >= AC_T || s.tick === 1) {
      s.acStart = s.tick
      acT = 0
      s.acKappa = Math.sqrt((AC_RISK * sig2Sec) / AC_ETA) // κ = √(λσ²/η)
      s.acDone = 0
      s.acArrival = mid
      s.acProceeds = 0
      s.acOrders++
    }
    const target = AC_X - acRemaining(AC_X, s.acKappa, AC_T, acT)
    const slice = Math.max(0, target - s.acDone)
    s.acProceeds += slice * obs.bid // a sell slice hits the real best bid
    s.acDone = target
    const shortfall = s.acDone * s.acArrival - s.acProceeds // $ given up vs selling all at arrival
    const rate = (AC_X * s.acKappa * Math.cosh(s.acKappa * (AC_T - acT))) / Math.sinh(s.acKappa * AC_T)

    s.prev = { mid, bid: obs.bid, ask: obs.ask, qb: obs.qb, qa: obs.qa }

    /* ---- sparklines ---- */
    const h = s.h
    push(h.mid, mid)
    push(h.kf, s.kf)
    push(h.sigma, sigma * 1e4)
    push(h.hawkes, lambda)
    push(h.edge, postMean)
    push(h.edgeLo, postMean - 2 * postSd)
    push(h.edgeHi, postMean + 2 * postSd)
    push(h.kyle, kyle.beta)
    push(h.ofi, ofi)
    push(h.asQ, s.asQ)

    const sd = (arr) => {
      const m = arr.reduce((a, b) => a + b, 0) / (arr.length || 1)
      return Math.sqrt(arr.reduce((a, b) => a + (b - m) * (b - m), 0) / (arr.length || 1))
    }
    const noiseCut = s.dMid.length > 20 ? 1 - sd(s.dKf) / (sd(s.dMid) || 1) : 0
    const meanOf = (a) => a.reduce((x, y) => x + y, 0) / (a.length || 1)
    const garchRatio = s.garchPred.length >= 200 ? meanOf(s.garchReal) / (meanOf(s.garchPred) || 1) : null
    const stressShare = meanOf(s.hmmStress)

    return {
      tick: s.tick,
      market: { mid, bid: obs.bid, ask: obs.ask, qb: obs.qb, qa: obs.qa, trades: trades.length, volume, tradeRate: s.rate },
      mc: { es: s.mc.es, var975: s.mc.var975, bins: s.mc.bins, varBin: s.mc.varBin, paths: s.mc.paths, horizonSec: MC_HORIZON * DT, notional: MC_NOTIONAL },
      garch: {
        sigmaBps: sigma * 1e4,
        sigma1mBps: sigma * Math.sqrt(120) * 1e4,
        persistence: G_ALPHA + G_BETA,
        longRunBps: Math.sqrt(s.longVar) * 1e4,
        alpha: G_ALPHA,
        beta: G_BETA,
      },
      hmm: { probs: s.hmm, guess, stressShare, baseBps: base * 1e4 },
      hawkes: { lambda, mu, branching: H_BRANCH, events: trades.length, rate: s.rate },
      bayes: { mean: postMean, sd: postSd, pEdge, n },
      kalman: { fair: s.kf, gain: s.kfGain, innov: s.kfInnov, noiseCut, mid },
      kyle: { lambdaHat: kyle.beta, r2: kyle.r2, flow: netFlow },
      ofi: { value: ofi, beta: ofiFit.beta, r2: ofiFit.r2 },
      as: { res: s.asRes, bid: s.asBid, ask: s.asAsk, spread, q: s.asQ, pnl: asPnl, tau, fills: s.asFills, mid },
      ac: { X: AC_X, T: AC_T, t: acT, kappa: s.acKappa, done: s.acDone, rate, shortfall, order: s.acOrders },
      validation: {
        varBreachRate: s.varChecks ? s.varBreaches / s.varChecks : 0,
        varChecks: s.varChecks,
        garchRatio,
        kyleR2: kyle.r2,
        ofiR2: ofiFit.r2,
        pEdge,
        bayesN: n,
      },
      hist: {
        mid: h.mid.slice(),
        kf: h.kf.slice(),
        sigma: h.sigma.slice(),
        hawkes: h.hawkes.slice(),
        edge: h.edge.slice(),
        edgeLo: h.edgeLo.slice(),
        edgeHi: h.edgeHi.slice(),
        kyle: h.kyle.slice(),
        ofi: h.ofi.slice(),
        asQ: h.asQ.slice(),
      },
    }
  }

  return { step }
}
