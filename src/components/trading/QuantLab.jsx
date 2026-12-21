import { Panel } from './Panel'
import { Flash } from './Flash'
import { acRemaining, REGIMES } from '../../lib/quantLab'

/**
 * Quant Lab view of the Trading System page: ten quant models running on the
 * live BTC-USD feed (data from useLiveMarket in the page), plus out-of-sample
 * checks against what the real price did next.
 */

/* ---------- formatters ---------- */

const usd0 = (v) => `$${Math.round(v).toLocaleString('en-US')}`
const usd2 = (v) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const signedUsd2 = (v) => `${v >= 0 ? '+' : '-'}$${Math.abs(v).toFixed(2)}`
const pct = (v, d = 1) => `${(v * 100).toFixed(d)}%`
const fix = (v, d = 2) => v.toFixed(d)
const signed = (v, d = 2) => `${v >= 0 ? '+' : ''}${v.toFixed(d)}`
/** Compact number for values that can be tiny or large (OFI, flow, λ̂). */
const smart = (v) => {
  const a = Math.abs(v)
  if (a === 0) return '0'
  if (a >= 1000) return v.toFixed(0)
  if (a >= 10) return v.toFixed(1)
  if (a >= 0.1) return v.toFixed(2)
  return v.toPrecision(2)
}

const REGIME_TONE = ['green', 'amber', 'red']

/* ---------- small SVG charts (one React render per tick, no rAF) ---------- */

const VB_W = 200
const VB_H = 60

function scaleY(lo, hi) {
  const span = hi - lo || 1
  return (v) => VB_H - 3 - ((v - lo) / span) * (VB_H - 6)
}

function pathOf(data, y) {
  if (data.length < 2) return ''
  const step = VB_W / (data.length - 1)
  return data.map((v, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')
}

/** lines: [{ data, color, width?, dash?, glow? }]; refs: horizontal guides; band: { lo, hi, color }. */
export function LineChart({ lines, refs = [], band }) {
  const all = []
  for (const l of lines) all.push(...l.data)
  if (all.length < 2) return null
  for (const r of refs) all.push(r.value)
  if (band) all.push(...band.lo, ...band.hi)
  const lo = Math.min(...all)
  const hi = Math.max(...all)
  const pad = (hi - lo || Math.abs(hi) || 1) * 0.08
  const y = scaleY(lo - pad, hi + pad)

  let bandPath = ''
  if (band && band.lo.length > 1) {
    const step = VB_W / (band.lo.length - 1)
    const top = band.hi.map((v, i) => `${i ? 'L' : 'M'}${(i * step).toFixed(1)} ${y(v).toFixed(1)}`).join(' ')
    const bottom = band.lo
      .map((v, i) => [i, v])
      .reverse()
      .map(([i, v]) => `L${(i * step).toFixed(1)} ${y(v).toFixed(1)}`)
      .join(' ')
    bandPath = `${top} ${bottom} Z`
  }

  return (
    <svg className="ts-fill" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="none" aria-hidden="true">
      {bandPath && <path d={bandPath} fill={band.color} />}
      {refs.map((r, i) => (
        <line key={i} x1="0" x2={VB_W} y1={y(r.value)} y2={y(r.value)} stroke={r.color} strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
      ))}
      {lines.map((l, i) => (
        <path
          key={i}
          d={pathOf(l.data, y)}
          fill="none"
          stroke={l.color}
          strokeWidth={l.width || 1.3}
          strokeDasharray={l.dash}
          vectorEffect="non-scaling-stroke"
          className={l.glow ? 'ts-lab-glow' : undefined}
        />
      ))}
    </svg>
  )
}

function Bars({ data, color = (v) => (v >= 0 ? '#34e89e' : '#ff3b5c'), zeroBased = true }) {
  if (!data.length) return null
  const max = Math.max(...data.map((v) => Math.abs(v)), 1e-12)
  const w = VB_W / data.length
  const mid = zeroBased ? VB_H / 2 : VB_H
  const scale = zeroBased ? VB_H / 2 - 2 : VB_H - 2
  return (
    <svg className="ts-fill" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="none" aria-hidden="true">
      {zeroBased && <line x1="0" x2={VB_W} y1={mid} y2={mid} stroke="rgba(255,255,255,0.12)" strokeWidth="1" vectorEffect="non-scaling-stroke" />}
      {data.map((v, i) => {
        const h = (Math.abs(v) / max) * scale
        const yTop = zeroBased ? (v >= 0 ? mid - h : mid) : VB_H - h
        return <rect key={i} x={i * w + w * 0.15} y={yTop} width={w * 0.7} height={Math.max(0.5, h)} fill={typeof color === 'function' ? color(v, i) : color} />
      })}
    </svg>
  )
}

/* ---------- card ---------- */

export function Kv({ label, value, display, tone = 'white' }) {
  return (
    <div className="ts-lab-kv">
      <div className="ts-kv-label">{label}</div>
      <Flash value={value} className={`ts-kv-value ts-${tone}`}>
        {display}
      </Flash>
    </div>
  )
}

function ModelCard({ n, title, subtitle, badge, badgeTone = 'cyan', formula, desc, kvs, help, children }) {
  return (
    <Panel title={`${String(n).padStart(2, '0')} · ${title}`} subtitle={subtitle} badge={badge} badgeTone={badgeTone} className="ts-lab-card" help={help}>
      <div className="ts-lab-body">
        <div className="ts-lab-formula" title={formula}>
          {formula}
        </div>
        <p className="ts-lab-desc">{desc}</p>
        <div className="ts-lab-kvs">
          {kvs.map((k) => (
            <Kv key={k.label} {...k} />
          ))}
        </div>
        <div className="ts-lab-viz">{children}</div>
      </div>
    </Panel>
  )
}

/* ---------- the ten models ---------- */

function MonteCarloCard({ mc }) {
  return (
    <ModelCard
      n={1}
      title="MONTE CARLO"
      subtitle="EXPECTED SHORTFALL"
      help={[
        'It simulates many possible next-60-second BTC moves from live volatility. ES 97.5% is the average loss in the worst 2.5% of those paths on a $100,000 long.',
        'VAR is the smallest loss in that worst group. A bigger number means the model expects a more costly bad minute right now.',
      ]}
      badge={`${mc.paths.toLocaleString('en-US')} PATHS`}
      formula="ES₉₇.₅% ≈ (L₁ + L₂ + … + Lₘ) / m"
      desc={`Draws ${mc.paths.toLocaleString('en-US')} possible next-${mc.horizonSec}s BTC paths from live GARCH volatility on a ${usd0(mc.notional)} long and averages the worst 2.5% of losses.`}
      kvs={[
        { label: 'ES 97.5%', value: Math.round(mc.es), display: usd0(mc.es), tone: 'red' },
        { label: 'VAR 97.5%', value: Math.round(mc.var975), display: usd0(mc.var975), tone: 'amber' },
        { label: 'ES / VAR', value: +(mc.es / (mc.var975 || 1)).toFixed(2), display: `${fix(mc.es / (mc.var975 || 1))}×`, tone: 'dim' },
      ]}
    >
      <Bars data={mc.bins} zeroBased={false} color={(v, i) => (i >= mc.varBin ? '#ff3b5c' : 'rgba(74,163,255,0.7)')} />
      <span className="ts-lab-tag">LOSS DISTRIBUTION · RED = WORST 2.5%</span>
    </ModelCard>
  )
}

function GarchCard({ garch, hist }) {
  return (
    <ModelCard
      n={2}
      title="GARCH (1,1)"
      subtitle="VOLATILITY"
      help={[
        'GARCH estimates how volatile BTC is right now. A big recent price shock or high past volatility raises the forecast.',
        'σ 1 MIN is the expected 1-minute move in basis points (0.01%). The dashed line is the long-run average it returns to.',
      ]}
      badge={`α ${garch.alpha} · β ${garch.beta}`}
      badgeTone="amber"
      formula="σ²ₜ = ω + αε²ₜ₋₁ + βσ²ₜ₋₁"
      desc="Forecasts next-tick BTC volatility from the last real price shock and the previous variance."
      kvs={[
        { label: 'σ TICK', value: +garch.sigmaBps.toFixed(3), display: `${fix(garch.sigmaBps, 3)} BPS`, tone: 'amber' },
        { label: 'σ 1 MIN', value: +garch.sigma1mBps.toFixed(2), display: `${fix(garch.sigma1mBps)} BPS` },
        { label: 'LONG-RUN σ', value: +garch.longRunBps.toFixed(3), display: `${fix(garch.longRunBps, 3)} BPS`, tone: 'dim' },
      ]}
    >
      <LineChart lines={[{ data: hist.sigma, color: '#f5a524', glow: true }]} refs={[{ value: garch.longRunBps, color: 'rgba(255,255,255,0.25)' }]} />
      <span className="ts-lab-tag">σ (BPS PER 0.5 S) · DASHED = LONG-RUN</span>
    </ModelCard>
  )
}

function HmmCard({ hmm }) {
  return (
    <ModelCard
      n={3}
      title="HIDDEN MARKOV"
      subtitle="REGIME"
      help={[
        'The model guesses which state BTC is in: Calm, Active or Stress. The bars show the chance of each state now.',
        'Stress means large, fast moves are more likely. The DESK header REGIME value comes from this model.',
      ]}
      badge={REGIMES[hmm.guess]}
      badgeTone={hmm.guess === 2 ? 'red' : hmm.guess === 1 ? 'amber' : 'green'}
      formula="αₜ(j) = bⱼ(rₜ) Σᵢ αₜ₋₁(i)aᵢⱼ"
      desc="Forward algorithm: probability BTC is Calm, Active or Stress given every real return so far."
      kvs={[
        { label: 'MODEL SAYS', value: hmm.guess, display: REGIMES[hmm.guess], tone: REGIME_TONE[hmm.guess] },
        { label: 'P(STRESS)', value: +hmm.probs[2].toFixed(3), display: pct(hmm.probs[2], 0), tone: 'red' },
        { label: 'STRESS 5 MIN', value: +hmm.stressShare.toFixed(3), display: pct(hmm.stressShare, 0), tone: 'dim' },
      ]}
    >
      <div className="ts-lab-probs">
        {REGIMES.map((name, j) => (
          <div className="ts-lab-prob" key={name}>
            <span className="ts-lab-prob-name">{name}</span>
            <span className="ts-lab-prob-track">
              <span className={`ts-lab-prob-fill is-${REGIME_TONE[j]}`} style={{ width: `${(hmm.probs[j] * 100).toFixed(1)}%` }} />
            </span>
            <span className="ts-lab-prob-val">{pct(hmm.probs[j], 0)}</span>
          </div>
        ))}
      </div>
    </ModelCard>
  )
}

function HawkesCard({ hawkes, hist }) {
  return (
    <ModelCard
      n={4}
      title="HAWKES PROCESS"
      subtitle="ORDER CLUSTERS"
      help={[
        'Each real trade can trigger more trades, and that effect fades with time. λ is the current trade intensity and μ is the normal base rate.',
        'When λ is far above μ, a burst of trading is under way. The DESK event log marks this as a BURST.',
      ]}
      badge={`BRANCH ${fix(hawkes.branching)}`}
      formula="λ(t) = μ + Σ α·e⁻ᵝ⁽ᵗ⁻ᵗⁱ⁾"
      desc="Every real BTC trade raises the chance of more trades, then decays: shows bursts of market pressure."
      kvs={[
        { label: 'λ(t) NOW', value: +hawkes.lambda.toFixed(2), display: `${fix(hawkes.lambda)}/S`, tone: hawkes.lambda > Math.max(1, hawkes.rate) * 2 ? 'red' : 'green' },
        { label: 'BASE μ', value: +hawkes.mu.toFixed(2), display: `${fix(hawkes.mu)}/S`, tone: 'dim' },
        { label: 'TRADES/TICK', value: hawkes.events, display: hawkes.events },
      ]}
    >
      <LineChart lines={[{ data: hist.hawkes, color: '#34e89e', glow: true }]} refs={[{ value: hawkes.mu, color: 'rgba(255,255,255,0.25)' }]} />
      <span className="ts-lab-tag">INTENSITY λ · DASHED = μ</span>
    </ModelCard>
  )
}

function BayesCard({ bayes, hist }) {
  const tone = bayes.pEdge > 0.95 ? 'green' : bayes.pEdge < 0.05 ? 'red' : 'amber'
  return (
    <ModelCard
      n={5}
      title="BAYESIAN INFERENCE"
      subtitle="TRADING EDGE"
      help={[
        'This checks if the trend signal has a real edge. It updates the average edge per tick and how unsure the estimate is.',
        'P(edge > 0) near 1 means the edge is likely real. Near 0.5 means the data does not prove an edge yet; near 0 means the edge looks negative.',
      ]}
      badge={`N ${bayes.n}`}
      badgeTone="grey"
      formula="P(θ|D) = P(D|θ) × P(θ) / P(D)"
      desc="Updates the edge of the Kalman trend signal on real BTC moves (bps per tick) and its uncertainty."
      kvs={[
        { label: 'EDGE θ̂', value: +bayes.mean.toFixed(4), display: `${signed(bayes.mean, 4)} BPS`, tone: bayes.mean >= 0 ? 'green' : 'red' },
        { label: 'POSTERIOR SD', value: +bayes.sd.toFixed(4), display: fix(bayes.sd, 4), tone: 'dim' },
        { label: 'P(θ > 0)', value: +bayes.pEdge.toFixed(3), display: pct(bayes.pEdge, 1), tone },
      ]}
    >
      <LineChart
        lines={[{ data: hist.edge, color: '#4aa3ff', glow: true }]}
        band={{ lo: hist.edgeLo, hi: hist.edgeHi, color: 'rgba(74,163,255,0.14)' }}
        refs={[{ value: 0, color: 'rgba(255,255,255,0.3)' }]}
      />
      <span className="ts-lab-tag">POSTERIOR MEAN · BAND = ±2 SD</span>
    </ModelCard>
  )
}

function KalmanCard({ kalman, hist }) {
  return (
    <ModelCard
      n={6}
      title="KALMAN FILTER"
      subtitle="FAIR VALUE"
      help={[
        'The filter tracks a fair value for BTC and slowly follows the real mid price. The surprise is the gap between the mid and the fair value.',
        'A big gap can mean price is stretched. The DESK EDGE OSCILLATOR uses this fair value for its KALMAN TREND line.',
      ]}
      badge={`K ${fix(kalman.gain)}`}
      formula="θ̂ₜ = θ̂ₜ₋₁ + Kₜeₜ"
      desc="Keeps a running fair-value estimate of BTC and moves it by gain K times the surprise e = mid − θ̂."
      kvs={[
        { label: 'FAIR θ̂', value: +kalman.fair.toFixed(2), display: usd2(kalman.fair), tone: 'cyan' },
        { label: 'MID', value: +kalman.mid.toFixed(2), display: usd2(kalman.mid) },
        { label: 'SURPRISE e', value: +kalman.innov.toFixed(2), display: signed(kalman.innov), tone: kalman.innov >= 0 ? 'green' : 'red' },
      ]}
    >
      <LineChart
        lines={[
          { data: hist.mid, color: 'rgba(232,238,247,0.4)', width: 1 },
          { data: hist.kf, color: '#4aa3ff', width: 1.5, glow: true },
        ]}
      />
      <span className="ts-lab-tag">GREY = REAL MID · BLUE = FILTERED FAIR θ̂</span>
    </ModelCard>
  )
}

function KyleCard({ kyle, hist }) {
  return (
    <ModelCard
      n={7}
      title="KYLE MODEL"
      subtitle="PRICE IMPACT"
      help={[
        'It estimates how many dollars BTC moves for each 1 BTC of net order flow. A higher lambda means the order book is thinner and price reacts more.',
        'R² shows how well the line fits, from 0 to 1. Above 0.1 means the fit is useful; near 0 means flow does not explain the move well right now.',
      ]}
      badge={`R² ${fix(kyle.r2)}`}
      badgeTone="amber"
      formula="ΔP = λ(X + U)"
      desc="How many dollars BTC moves per 1 BTC of net buying (informed X + random U), fitted on the last 2 minutes of real trades."
      kvs={[
        { label: 'λ̂ ESTIMATE', value: +kyle.lambdaHat.toFixed(3), display: `$${smart(kyle.lambdaHat)}/BTC`, tone: 'amber' },
        { label: 'R²', value: +kyle.r2.toFixed(3), display: fix(kyle.r2), tone: 'cyan' },
        { label: 'NET FLOW', value: +kyle.flow.toFixed(4), display: `${kyle.flow >= 0 ? '+' : ''}${smart(kyle.flow)} BTC`, tone: kyle.flow >= 0 ? 'green' : 'red' },
      ]}
    >
      <LineChart lines={[{ data: hist.kyle, color: '#f5a524', glow: true }]} refs={[{ value: 0, color: 'rgba(255,255,255,0.2)' }]} />
      <span className="ts-lab-tag">λ̂ OVER TIME ($ PER BTC)</span>
    </ModelCard>
  )
}

function OfiCard({ ofi, hist }) {
  return (
    <ModelCard
      n={8}
      title="ORDER FLOW IMBALANCE"
      subtitle="BEST BID / ASK"
      help={[
        'Order flow imbalance measures buying or selling pressure from size changes at the best bid and ask. Positive means buyers are pressing the ask.',
        'β shows how much price moves per unit of that pressure, and R² shows how well the fit works.',
      ]}
      badge={`R² ${fix(ofi.r2)}`}
      badgeTone="green"
      formula="ΔPₜ = β × OFIₜ + εₜ"
      desc="Turns changes in real size and price at the best bid and ask into a signed pressure number, then fits β."
      kvs={[
        { label: 'OFI NOW', value: +ofi.value.toFixed(4), display: `${ofi.value >= 0 ? '+' : ''}${smart(ofi.value)}`, tone: ofi.value >= 0 ? 'green' : 'red' },
        { label: 'β̂', value: +ofi.beta.toFixed(4), display: `$${smart(ofi.beta)}` },
        { label: 'R²', value: +ofi.r2.toFixed(3), display: fix(ofi.r2), tone: 'cyan' },
      ]}
    >
      <Bars data={hist.ofi} />
      <span className="ts-lab-tag">OFI PER TICK (BTC) · GREEN BUY / RED SELL</span>
    </ModelCard>
  )
}

function AsCard({ as, hist }) {
  return (
    <ModelCard
      n={9}
      title="AVELLANEDA-STOIKOV"
      subtitle="PAPER MARKET MAKING"
      help={[
        'This is a paper market-making strategy. It makes a bid and an ask around the fair value and counts a fill only when a real BTC trade hits the quote.',
        'Inventory q shows the paper BTC held, and PAPER PNL is its value at the real mid. No orders are sent.',
      ]}
      badge={`T−t ${Math.ceil(as.tau)}S`}
      badgeTone="grey"
      formula="r = S − qγσ²(T − t)"
      desc="Paper quotes around the real mid. A quote counts as filled only when a real BTC trade crosses it. No orders are sent."
      kvs={[
        { label: 'RESERVATION r', value: +as.res.toFixed(2), display: usd2(as.res), tone: 'cyan' },
        { label: 'QUOTES vs MID', value: +as.bid.toFixed(2), display: `${signed(as.bid - as.mid, 1)} / ${signed(as.ask - as.mid, 1)}` },
        { label: 'SPREAD δ', value: +as.spread.toFixed(2), display: `$${fix(as.spread)}`, tone: 'amber' },
        { label: 'INVENTORY q', value: as.q, display: `${signed(as.q, 2)} BTC`, tone: as.q >= 0 ? 'green' : 'red' },
        { label: 'PAPER PNL', value: +as.pnl.toFixed(2), display: signedUsd2(as.pnl), tone: as.pnl >= 0 ? 'green' : 'red' },
        { label: 'FILLS', value: as.fills, display: as.fills.toLocaleString('en-US'), tone: 'dim' },
      ]}
    >
      <LineChart lines={[{ data: hist.asQ, color: '#4aa3ff', glow: true }]} refs={[{ value: 0, color: 'rgba(255,255,255,0.3)' }]} />
      <span className="ts-lab-tag">PAPER INVENTORY q (BTC)</span>
    </ModelCard>
  )
}

function AcCard({ ac }) {
  const N = 48
  const curve = []
  const twap = []
  for (let i = 0; i <= N; i++) {
    const t = (i / N) * ac.T
    curve.push(acRemaining(ac.X, ac.kappa, ac.T, t))
    twap.push(ac.X * (1 - t / ac.T))
  }
  const y = scaleY(0, ac.X)
  const mx = (ac.t / ac.T) * VB_W
  const my = y(ac.X - ac.done)
  return (
    <ModelCard
      n={10}
      title="ALMGREN-CHRISS"
      subtitle="PAPER EXECUTION"
      help={[
        'This is a paper plan to sell 1 BTC over 60 seconds. It sells faster when volatility is high and slower when the market is calm.',
        'Shortfall is the gap between the average sale price and the price at the start. A negative shortfall means the paper plan sold above the start price.',
      ]}
      badge={`ORDER #${ac.order}`}
      badgeTone="green"
      formula="x(t) = X sinh[κ(T − t)] / sinh(κT)"
      desc={`Paper plan to sell ${ac.X} BTC over ${ac.T}s into the real best bid. Higher live volatility raises κ and front-loads the selling.`}
      kvs={[
        { label: 'κT', value: +(ac.kappa * ac.T).toFixed(2), display: fix(ac.kappa * ac.T), tone: 'amber' },
        { label: 'SOLD', value: +ac.done.toFixed(3), display: `${fix(ac.done, 3)} / ${ac.X}`, tone: 'green' },
        { label: 'SHORTFALL', value: +ac.shortfall.toFixed(2), display: signedUsd2(-ac.shortfall), tone: ac.shortfall <= 0 ? 'green' : 'red' },
      ]}
    >
      <div className="ts-lab-plot">
        <svg className="ts-fill" viewBox={`0 0 ${VB_W} ${VB_H}`} preserveAspectRatio="none" aria-hidden="true">
          <path d={pathOf(twap, y)} fill="none" stroke="rgba(255,255,255,0.25)" strokeWidth="1" strokeDasharray="3 3" vectorEffect="non-scaling-stroke" />
          <path d={pathOf(curve, y)} fill="none" stroke="#34e89e" strokeWidth="1.5" vectorEffect="non-scaling-stroke" className="ts-lab-glow" />
          <line x1={mx} x2={mx} y1="0" y2={VB_H} stroke="rgba(245,165,36,0.45)" strokeWidth="1" vectorEffect="non-scaling-stroke" />
        </svg>
        <span className="ts-lab-dot" style={{ left: `${(mx / VB_W) * 100}%`, top: `${(my / VB_H) * 100}%` }} />
      </div>
      <span className="ts-lab-tag">HOLDINGS x(t) · DASHED = EVEN SPLIT (TWAP)</span>
    </ModelCard>
  )
}

/* ---------- validation strip ---------- */

function Check({ label, value, status, note }) {
  return (
    <div className={`ts-lab-check is-${status}`}>
      <span className="ts-lab-check-label">{label}</span>
      <span className="ts-lab-check-value">{value}</span>
      <span className="ts-lab-check-note">{note}</span>
    </div>
  )
}

export function FeedPill({ feed, market }) {
  const live = feed.state === 'live'
  return (
    <span className={`ts-lab-feed ${live ? 'is-live' : 'is-wait'}`}>
      <span className="ts-lab-feed-dot" />
      {live ? `LIVE · ${feed.provider} BTC-USD` : feed.state === 'off' ? 'FEED OFFLINE · RETRYING' : `CONNECTING${feed.provider ? ` · ${feed.provider}` : ''}`}
      {live && market && <b>{usd2(market.mid)}</b>}
    </span>
  )
}

function ValidationStrip({ v, feed, market }) {
  // 60 s windows checked every 2 s overlap heavily, so judge only after 300 checks (~10 min)
  const varReady = v.varChecks >= 300
  const varOk = v.varBreachRate >= 0.005 && v.varBreachRate <= 0.05
  const g = v.garchRatio
  return (
    <div className="ts-lab-valid">
      <span className="ts-lab-valid-title">OUT-OF-SAMPLE CHECKS ON REAL BTC</span>
      <Check
        label="VAR 97.5% BREACHES"
        value={varReady ? pct(v.varBreachRate) : '—'}
        status={!varReady ? 'wait' : varOk ? 'pass' : 'warn'}
        note={varReady ? `TARGET 2.5% · ${v.varChecks} CHECKS` : `COLLECTING ${v.varChecks}/300 CHECKS`}
      />
      <Check
        label="GARCH REALIZED / FORECAST"
        value={g == null ? '—' : `${fix(g)}×`}
        status={g == null ? 'wait' : g >= 0.7 && g <= 1.4 ? 'pass' : 'warn'}
        note={g == null ? 'NEEDS 100 S OF DATA' : 'TARGET 1.00×'}
      />
      <Check label="KYLE FIT R²" value={fix(v.kyleR2)} status={v.kyleR2 >= 0.1 ? 'pass' : 'wait'} note="REAL FLOW · 2 MIN" />
      <Check label="OFI FIT R²" value={fix(v.ofiR2)} status={v.ofiR2 >= 0.1 ? 'pass' : 'wait'} note="REAL BOOK · 2 MIN" />
      <Check
        label="TREND SIGNAL P(EDGE > 0)"
        value={pct(v.pEdge)}
        status={v.pEdge > 0.95 ? 'pass' : v.pEdge < 0.05 ? 'fail' : 'wait'}
        note={v.pEdge > 0.95 ? 'EDGE CONFIRMED' : v.pEdge < 0.05 ? "NEGATIVE EDGE · DON'T TRADE" : `NOT PROVEN · N ${v.bayesN}`}
      />
      <FeedPill feed={feed} market={market} />
    </div>
  )
}

/* ---------- view ---------- */

export function QuantLab({ snap, feed }) {
  if (!snap) {
    return (
      <div className="ts-lab ts-lab--empty">
        <div className="ts-lab-waiting">
          <FeedPill feed={feed} />
          <p>Waiting for the first real BTC-USD prices. The 10 models start as soon as the live feed sends data.</p>
        </div>
      </div>
    )
  }

  const h = snap.hist
  return (
    <div className="ts-lab">
      <MonteCarloCard mc={snap.mc} />
      <GarchCard garch={snap.garch} hist={h} />
      <HmmCard hmm={snap.hmm} />
      <HawkesCard hawkes={snap.hawkes} hist={h} />
      <BayesCard bayes={snap.bayes} hist={h} />
      <KalmanCard kalman={snap.kalman} hist={h} />
      <KyleCard kyle={snap.kyle} hist={h} />
      <OfiCard ofi={snap.ofi} hist={h} />
      <AsCard as={snap.as} hist={h} />
      <AcCard ac={snap.ac} />
      <ValidationStrip v={snap.validation} feed={feed} market={snap.market} />
    </div>
  )
}
