import { LogOut } from 'lucide-react'
import { Panel } from '../components/trading/Panel'
import { Flash, useFlash } from '../components/trading/Flash'
import { useSimulatedFeed } from '../hooks/useSimulatedFeed'
import {
  EdgeOscillatorChart,
  MonteCarloFanChart,
  QuantMetricsChart,
  TradeTapeChart,
  MatchRiverChart,
} from '../components/trading/charts'
import { TorusSwarm, SignalOverlay } from '../components/trading/TorusSwarm'
import { navigate } from '../lib/router'
import { signOut, DEFAULT_USERNAME } from '../lib/auth'
import '../components/trading/trading.css'

/* ------------------------------------------------------------------ */
/* Static layout data (not part of the feed)                           */
/* ------------------------------------------------------------------ */

const TORUS_AXIS = [
  { label: 'TAPE', tone: 'white' },
  { label: 'FLOW', tone: 'amber' },
  { label: 'BBCL', tone: 'green' },
  { label: 'VOL', tone: 'amber' },
  { label: 'CHG', tone: 'cyan' },
  { label: 'FAX', tone: 'white' },
  { label: 'SLB', tone: 'amber' },
  { label: 'SPDR', tone: 'white' },
]

const FOOT_RULES = [
  'ENTRY = FAIR + ASK + 2.5¢',
  '1/4 KELLY',
  '≤2% OF BANK',
  'GUARD VETO',
  'SPREAD ≥ 3¢',
  'DEPTH < SIZE',
  'RISK CAP',
  'COOLDOWN',
  'TAKE WHEN THE BOOK CATCHES',
]

/* ------------------------------------------------------------------ */
/* Formatters                                                          */
/* ------------------------------------------------------------------ */

const fmtUsd0 = (v) => `$${Math.round(v).toLocaleString('en-US')}`
const fmtSignedUsd = (v) =>
  `${v >= 0 ? '+' : '-'}$${Math.abs(v).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const fmtEdge = (v) => `${v >= 0 ? '+' : ''}${v.toFixed(2)}¢`
const fmtPrice = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 })

/* ------------------------------------------------------------------ */
/* Static SVG placeholder for the entanglement radar (not a canvas)    */
/* ------------------------------------------------------------------ */

function StaticEntangleChart() {
  return (
    <svg className="ts-fill" viewBox="0 0 200 140" aria-hidden="true">
      <circle cx="100" cy="74" r="56" fill="rgba(74,163,255,0.03)" stroke="rgba(74,163,255,0.35)" strokeWidth="1" />
      <circle cx="100" cy="74" r="38" fill="none" stroke="rgba(74,163,255,0.16)" strokeWidth="1" strokeDasharray="2 4" />
      <ellipse cx="100" cy="74" rx="56" ry="18" fill="none" stroke="rgba(74,163,255,0.16)" strokeWidth="1" />
      <ellipse cx="100" cy="74" rx="20" ry="56" fill="none" stroke="rgba(74,163,255,0.16)" strokeWidth="1" />
      <line x1="66" y1="118" x2="130" y2="30" stroke="#ff3b5c" strokeWidth="1.2" strokeDasharray="3 2" />
      <line x1="100" y1="74" x2="130" y2="30" stroke="rgba(232,238,247,0.5)" strokeWidth="0.9" />
      <line x1="100" y1="74" x2="66" y2="118" stroke="rgba(232,238,247,0.35)" strokeWidth="0.9" />
      <line x1="100" y1="74" x2="60" y2="62" stroke="rgba(232,238,247,0.35)" strokeWidth="0.9" />
      <line x1="100" y1="74" x2="142" y2="88" stroke="rgba(232,238,247,0.35)" strokeWidth="0.9" />
      <circle cx="100" cy="74" r="4" fill="#4aa3ff" />
      <circle cx="100" cy="74" r="8" fill="none" stroke="rgba(74,163,255,0.4)" />
      <circle cx="130" cy="30" r="3" fill="#ff3b5c" />
      <circle cx="66" cy="118" r="2.5" fill="#34e89e" />
      <circle cx="60" cy="62" r="2.5" fill="#f5a524" />
      <circle cx="142" cy="88" r="2.5" fill="#e8eef7" />
      <circle cx="44" cy="96" r="2" fill="#4aa3ff" />
      <circle cx="156" cy="52" r="2" fill="#34e89e" />
      <text x="118" y="20" fill="#e8eef7" fontSize="7" fontFamily="JetBrains Mono, monospace" letterSpacing="1">ETH #13</text>
    </svg>
  )
}

function NoiseChart({ data }) {
  const d = data
    .map((v, i) => `${i === 0 ? 'M' : 'L'}${((i * 300) / (data.length - 1)).toFixed(1)} ${(100 - (v / 100) * 80 - 10).toFixed(1)}`)
    .join(' ')
  return (
    <svg className="ts-fill" viewBox="0 0 300 100" preserveAspectRatio="none" aria-hidden="true">
      <path d={`${d} L300 100 L0 100 Z`} fill="rgba(52,232,158,0.07)" />
      <path d={d} fill="none" stroke="#34e89e" strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

function MiniSpark({ points, color = '#4aa3ff' }) {
  const d = points.map((p, i) => `${i === 0 ? 'M' : 'L'}${((i * 60) / (points.length - 1)).toFixed(1)} ${(18 - p * 0.16).toFixed(1)}`).join(' ')
  return (
    <svg className="ts-score-spark" viewBox="0 0 60 20" preserveAspectRatio="none" aria-hidden="true">
      <path d={d} fill="none" stroke={color} strokeWidth="1.2" vectorEffect="non-scaling-stroke" />
    </svg>
  )
}

/* ------------------------------------------------------------------ */
/* Panels                                                              */
/* ------------------------------------------------------------------ */

function Kv({ label, value, display, tone = '' }) {
  return (
    <div>
      <div className="ts-kv-label">{label}</div>
      <Flash value={value} className={`ts-kv-value ts-${tone || 'white'}`}>
        {display}
      </Flash>
    </div>
  )
}

/** Small titled box used inside Score Ladder and Match River. */
function MiniBox({ title, extra, children }) {
  return (
    <div className="ts-mini-box">
      <div className="ts-mini-title">
        <span>{title}</span>
        {extra}
      </div>
      {children}
    </div>
  )
}

function Header({ feed, onLogout }) {
  const h = feed.header
  const stats = [
    { label: 'BTC · SPOT', value: h.btc, display: fmtUsd0(h.btc), tone: 'is-green' },
    { label: 'FILLS', value: h.fills, display: h.fills },
    { label: 'AVG EDGE', value: h.avgEdge, display: `+${h.avgEdge.toFixed(1)}¢`, tone: 'is-green' },
    { label: 'SWARM P(UP)', value: h.swarmPUp, display: h.swarmPUp.toFixed(3), tone: 'is-amber' },
    { label: 'WINNER', value: h.winner, display: h.winner },
    { label: 'KILL-SW', value: h.killSw, display: h.killSw, tone: h.killSw === 'ON' ? 'is-red' : '' },
  ]
  return (
    <header className="ts-head">
      <span className="ts-logo">Q</span>
      <div className="ts-brand">
        <span className="ts-brand-title">QUANT // TRADING SYSTEM</span>
        <span className="ts-brand-sub">
          <span className="ts-badge ts-badge--cyan">CRYPTO 5M · 4 BOOKS</span>
          <span className="ts-badge">LIVE · SIM</span>
          <span className="ts-mute">PAPER DESK · {DEFAULT_USERNAME}</span>
        </span>
      </div>

      <div className="ts-head-stats">
        {stats.map((s) => (
          <div className="ts-stat" key={s.label}>
            <span className="ts-stat-label">{s.label}</span>
            <Flash value={s.value} className={`ts-stat-value ${s.tone || ''}`}>{s.display}</Flash>
          </div>
        ))}
        <div className="ts-clock">
          <span className="ts-stat-label">UTC CLOCK</span>
          <span className="ts-clock-time">{feed.clock} UTC</span>
        </div>
      </div>

      <button type="button" className="ts-logout" onClick={onLogout} title="Log out of Trading System">
        <LogOut size={10} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 3 }} />
        LOG OUT
      </button>
    </header>
  )
}

function NewsTicker({ items }) {
  return (
    <div className="ts-ticker">
      <span className="ts-live-pill">● LIVE FEED</span>
      <div className="ts-ticker-viewport">
        <div className="ts-ticker-track">
          {[0, 1].map((copy) => (
            <div key={copy} className="ts-ticker-copy" aria-hidden={copy === 1}>
              {items.map((t) => (
                <span key={`${copy}-${t.id}`} className="ts-ticker-item">
                  <b>{t.who}</b> {t.text} <span className={t.up ? 'ts-green' : 'ts-red'}>{t.gain}</span> ·{' '}
                  <span className={t.up ? 'ts-green' : 'ts-red'}>{t.pct}</span>
                </span>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  )
}

function MatrixRow({ row, r, selected }) {
  return (
    <>
      <span className="ts-matrix-rowlabel">{row.sym}</span>
      {row.cells.map((v, c) => {
        const alpha = Math.min(0.42, 0.1 + Math.abs(v) / 80)
        const bg = v >= 0 ? `rgba(52,232,158,${alpha.toFixed(2)})` : `rgba(255,59,92,${alpha.toFixed(2)})`
        const isSel = selected.some(([sr, sc]) => sr === r && sc === c)
        return (
          <Flash key={c} value={v} className={`ts-matrix-cell ${isSel ? 'is-sel' : ''}`} style={{ background: bg }}>
            {v > 0 ? `+${v}` : v}
          </Flash>
        )
      })}
    </>
  )
}

function WalletPanel({ wallet, matrix }) {
  return (
    <Panel title="WALLET" subtitle="POLYMARKET" badge="LIVE">
      <div className="ts-row">
        <span className="ts-kv-label">ALL-TIME PNL</span>
        <span className="ts-tiny ts-mute">USDC · 1D 1.02</span>
      </div>
      <Flash value={wallet.pnl} className="ts-wallet-pnl">{fmtSignedUsd(wallet.pnl)}</Flash>
      <div className="ts-wallet-sub">
        <Flash value={wallet.last3} className="ts-dim">{`+$${Math.round(wallet.last3).toLocaleString('en-US')}`}</Flash> LAST 3 CLOSED · BTC UP OR DOWN
      </div>
      <div className="ts-wallet-stats">
        <div>
          <div className="ts-wallet-stat-label">BANKROLL</div>
          <Flash value={wallet.bankroll} className="ts-wallet-stat-value">{`$${wallet.bankroll.toFixed(2)}`}</Flash>
        </div>
        <div>
          <div className="ts-wallet-stat-label">DEPOSITS</div>
          <div className="ts-wallet-stat-value">{wallet.deposits.toLocaleString('en-US')}</div>
        </div>
        <div>
          <div className="ts-wallet-stat-label">POSITIONS</div>
          <Flash value={wallet.positions} className="ts-wallet-stat-value">{`$${wallet.positions.toFixed(2)}`}</Flash>
        </div>
      </div>
      <div className="ts-matrix">
        <div className="ts-matrix-title">
          <span>▸ PAYOFF MATRIX · NODES + STRIKE LEVELS</span>
          <span className="ts-badge ts-badge--grey">LOW</span>
        </div>
        <div className="ts-matrix-grid">
          {matrix.rows.map((row, r) => (
            <MatrixRow key={row.sym} row={row} r={r} selected={matrix.selected} />
          ))}
        </div>
      </div>
    </Panel>
  )
}

function EdgePanel({ edge }) {
  const rawTone = edge.raw >= 0 ? 'green' : 'red'
  const bookTone = edge.book >= 0 ? 'green' : 'red'
  return (
    <Panel
      title="EDGE OSCILLATOR"
      subtitle="MODEL VS BOOK VS CROWD"
      badge="LIVE"
      badgeTone="green"
      right={<Flash value={edge.raw} className={`ts-tiny ts-${rawTone}`}>{fmtEdge(edge.raw)}</Flash>}
    >
      <div className="ts-chart-row">
        <div className="ts-chart-wrap">
          <EdgeOscillatorChart edge={edge} />
        </div>
        <div className="ts-rail">
          <Kv label="RAW EDGE" value={edge.raw} display={fmtEdge(edge.raw)} tone={rawTone} />
          <Kv label="BOOK EDGE" value={edge.book} display={fmtEdge(edge.book)} tone={bookTone} />
          <Kv label="CROWD EDGE" value={edge.crowd} display={edge.crowd.toFixed(3)} tone="dim" />
          <Kv label="EDGE REMAINING" value={edge.remaining} display={edge.remaining.toFixed(1)} tone="amber" />
        </div>
      </div>
    </Panel>
  )
}

function ExitPanel({ exit }) {
  return (
    <Panel
      title="EXIT SIMULATOR"
      subtitle="MONTE CARLO · 3 BARRIERS"
      badge="LIVE"
      badgeTone="amber"
      right={<Flash value={exit.pUp} className="ts-tiny ts-amber">{`P(UP) ${exit.pUp.toFixed(2)}`}</Flash>}
    >
      <div className="ts-chart-row">
        <div className="ts-chart-wrap">
          <MonteCarloFanChart exit={exit} />
        </div>
        <div className="ts-rail">
          <Kv label="P(UP)" value={exit.pUp} display={exit.pUp.toFixed(2)} tone="amber" />
          <Kv label="P(DOWN)" value={exit.pDown} display={exit.pDown.toFixed(2)} tone="amber" />
          <Kv label="P(TOUCH)" value={0} display="0.00" tone="red" />
          <Kv label="EXIT" value={exit.exitPct} display={`+${Math.round(exit.exitPct)}%`} tone="green" />
        </div>
      </div>
    </Panel>
  )
}

function EntanglePanel({ entangle }) {
  return (
    <Panel title="ENTANGLEMENT MAP" subtitle="HOLDERS" badge="LIVE" badgeTone="green">
      <div className="ts-row ts-tiny ts-mute" style={{ marginBottom: 4 }}>
        <span>
          <Flash value={entangle.orders} className="ts-mute">{entangle.orders}</Flash> ORDERS ·{' '}
          <Flash value={entangle.wallets} className="ts-mute">{entangle.wallets}</Flash> WALLETS
        </span>
        <span className="ts-cyan">ETH #13</span>
      </div>
      <div className="ts-entangle-bars" aria-hidden="true">
        {entangle.bars.map((h, i) => (
          <span key={i} style={{ height: `${(h / 40) * 100}%` }} />
        ))}
      </div>
      <div className="ts-chart-wrap" style={{ background: '#080d17' }}>
        <StaticEntangleChart />
        <span className="ts-canvas-tag">RADAR · STATIC</span>
      </div>
    </Panel>
  )
}

function TorusPanel({ torus }) {
  return (
    <Panel
      title="HIROFISH"
      subtitle="SWARM HILL · SEVEN SEEDS · 4,096 AGENTS · GPU · WEBGL2"
      badge="LIVE · CANVAS"
      badgeTone="green"
      bodyClassName="ts-panel-body--flush"
    >
      <div className="ts-torus-body">
        <div className="ts-torus-axis">
          {TORUS_AXIS.map((a) => (
            <span key={a.label} className={`is-${a.tone}`}>
              {a.label}
            </span>
          ))}
        </div>
        <TorusSwarm torus={torus} />
        <div className="ts-torus-right">
          <Flash value={torus.open} className="ts-mute">{`OPEN ${torus.open.toFixed(1)}%`}</Flash>
          <span>AXIS LOCK</span>
          <span className="ts-cyan">{torus.agents.toLocaleString('en-US')} AGENTS</span>
          <span>SEVEN SEEDS</span>
          <Flash value={torus.pUp} className="ts-amber">{`${torus.pUp.toFixed(3)} P(UP)`}</Flash>
          <span>GPU · WEBGL2</span>
        </div>
      </div>
      <div className="ts-torus-foot">
        <div className="ts-signal-box">
          SIGNAL AREA · {torus.signalMarket} ·{' '}
          <Flash value={torus.edge} className="ts-white">{`EDGE +${torus.edge.toFixed(1)}¢`}</Flash> · {torus.t}
          <br />
          <span style={{ color: '#c99a4a' }}>
            TAKE <Flash value={torus.take} className="ts-amber">{torus.take.toFixed(2)}</Flash> · ASK{' '}
            <Flash value={torus.ask} className="ts-amber">{torus.ask.toFixed(2)}</Flash> · 1/4 KELLY · DEPTH {torus.depth}
          </span>
        </div>
        <div className="ts-agent-box">
          <i /> AGENT QUEUE <Flash value={torus.queue} className="ts-white">{torus.queue.toLocaleString('en-US')}</Flash>{' '}
          <span className="ts-green">{torus.queuedPct}%</span> <span className="ts-mute">PLACED/S {torus.placed}</span>
        </div>
      </div>
    </Panel>
  )
}

function ScoreRow({ row }) {
  const rowFlash = useFlash(row.score)
  return (
    <div className={`ts-score-row ${rowFlash}`}>
      <Flash value={row.score} className={`ts-score-chip ${row.tone === 'red' ? 'is-red' : row.tone === 'green' ? 'is-green' : ''}`}>
        {row.score}
      </Flash>
      <div className="ts-score-text">
        <span className="ts-score-main">{row.main}</span>
        <Flash value={row.reason} className="ts-score-reason">{row.reason}</Flash>
      </div>
      <Flash value={row.side} className="ts-score-side">{row.side}</Flash>
      <span className="ts-score-gauge" style={{ '--pos': `${Math.round(row.pos)}%` }} />
      <span style={{ minWidth: 0 }}>
        <MiniSpark points={row.spark} color={row.color} />
      </span>
      <Flash value={row.pnl} className={`ts-score-pnl ${row.pnl >= 0 ? 'ts-green' : 'ts-red'}`}>
        {`${row.pnl >= 0 ? '+' : ''}${row.pnl.toFixed(2)}`}
      </Flash>
    </div>
  )
}

function ScorePanel({ scores, hist, strip }) {
  return (
    <Panel title="SCORE LADDER" subtitle="WHERE EACH DECISION LANDS" badge="ENTRY 2.62 · 626 IN" badgeTone="amber" className="ts-flex-score">
      <div className="ts-score-list">
        {scores.map((row) => (
          <ScoreRow key={row.id} row={row} />
        ))}
      </div>
      <div className="ts-score-minis">
        <MiniBox title="LAST 10 MINUTES" extra={<span className="ts-amber">FILLS 10</span>}>
          <div className="ts-mini-bars" aria-hidden="true">
            {hist.map((h, i) => (
              <span
                key={i}
                style={{
                  height: `${h}%`,
                  background: i === 3 || h > 90 ? '#34e89e' : i % 2 ? '#f5a524' : '#b8781a',
                }}
              />
            ))}
          </div>
        </MiniBox>
        <MiniBox title="SCORE STRIP · LAST 60 S" extra={<span className="ts-mute">42 / 58 PTS</span>}>
          <div className="ts-grow-min">
            <MiniSpark points={strip} color="#34e89e" />
          </div>
        </MiniBox>
      </div>
    </Panel>
  )
}

function QuantPanel({ quant }) {
  return (
    <Panel title="QUANT METRICS" subtitle="BTC / USD · STRIKE · CHAINLINK" badge="BTC 5M · #13" badgeTone="cyan" className="ts-flex-quant">
      <div className="ts-chart-wrap">
        <QuantMetricsChart quant={quant} />
      </div>
    </Panel>
  )
}

function MatchRiverPanel({ river }) {
  return (
    <Panel title="MATCH RIVER" subtitle="POLYMARKET BOOK · 500 MS TICKS" badge="PAPER · SIM" badgeTone="green">
      <div className="ts-row ts-tiny ts-mute" style={{ marginBottom: 3 }}>
        <span>
          TICK <Flash value={river.tick} className="ts-mute">{river.tick.toLocaleString('en-US')}</Flash> · 500 MS · ORDERBOOK 50ms
        </span>
        <span>
          PAPER/S <Flash value={river.paperPerS} className="ts-mute">{river.paperPerS.toLocaleString('en-US')}</Flash> · TAKE/S{' '}
          <Flash value={river.takePerS} className="ts-mute">{river.takePerS}</Flash> ·{' '}
          <span className="ts-green">
            HITS <Flash value={river.hits} className="ts-green">{river.hits.toFixed(1)}</Flash>
          </span>
        </span>
      </div>
      <div className="ts-river-canvas">
        <MatchRiverChart river={river} />
      </div>
      <div className="ts-river-labels">
        <span>BOOK / ASK</span>
        <span>SPREAD <Flash value={river.spread} className="ts-mute">{river.spread}</Flash></span>
        <span>MID PT</span>
        <Flash value={river.mid} className="ts-mute">{river.mid.toFixed(1)}</Flash>
        <span>TAKE</span>
      </div>
      <div className="ts-river-minis">
        <MiniBox title="PRESSURE" extra={<Flash value={river.pressure} className="ts-green">{river.pressure} S</Flash>}>
          <div className="ts-meter" aria-hidden="true">
            {river.meter.map((h, i) => (
              <span key={i} style={{ height: `${h}%` }} />
            ))}
          </div>
        </MiniBox>
        <MiniBox title="SPREAD NOISE · 500MS" extra={<span className="ts-amber">3.0–6.0</span>}>
          <div className="ts-grow-min">
            <NoiseChart data={river.noise} />
          </div>
        </MiniBox>
        <MiniBox title="VOL" extra={<Flash value={river.volTotal} className="ts-cyan">{river.volTotal.toLocaleString('en-US')}</Flash>}>
          <div className="ts-vol-bars" aria-hidden="true">
            {river.vol.map((h, i) => (
              <span key={i} style={{ height: `${h}%` }} />
            ))}
          </div>
        </MiniBox>
      </div>
    </Panel>
  )
}

function LogPanel({ log }) {
  return (
    <Panel title="AGENT LOG" subtitle="TAIL -F · SIX AGENTS" badge="2,211 · 3.4/s" badgeTone="green" className="ts-grow-1">
      <div className="ts-log">
        <div className="ts-log-head">
          <span>UTC</span>
          <span>TYPE</span>
          <span>MARKET</span>
          <span>MESSAGE</span>
        </div>
        {log.map((l) => (
          <div key={l.id} className={`ts-log-line ${l.fresh ? 'is-fresh' : ''}`}>
            <span className="ts-log-time">{l.time}</span>
            <span className={`ts-log-tag ${l.tone === 'green' ? 'is-green' : l.tone === 'amber' ? 'is-amber' : l.tone === 'red' ? 'is-red' : ''}`}>
              {l.tag}
            </span>
            <span className="ts-log-sym">{l.sym}</span>
            <span className="ts-log-msg">
              {l.parts.map((p, i) => (
                <span key={i} className={p.c ? `ts-${p.c}` : ''}>{p.t}</span>
              ))}
            </span>
          </div>
        ))}
      </div>
    </Panel>
  )
}

function TapePanel({ tape }) {
  return (
    <Panel title="TRADE TAPE" subtitle="EVERY PRINT ON THE BOOK" badge="SIM" badgeTone="grey" className="ts-grow-2">
      <div className="ts-tape">
        <div className="ts-tape-chart">
          <TradeTapeChart tape={tape} />
        </div>
        <div className="ts-tape-table">
          <div className="ts-tape-head">
            <span>PRICE</span>
            <span>SIZE</span>
            <span>SIDE</span>
          </div>
          {tape.rows.map((r) => (
            <div key={r.id} className={`ts-tape-row ${r.fresh ? 'is-fresh' : ''}`}>
              <span>{fmtPrice(r.px)}</span>
              <span>{r.sz.toFixed(3)}</span>
              <span className={r.side === 'BUY' ? 'is-green' : 'is-red'}>{r.side}</span>
            </div>
          ))}
        </div>
      </div>
    </Panel>
  )
}

function FooterTicker() {
  return (
    <footer className="ts-foot">
      <div className="ts-foot-viewport">
        <div className="ts-foot-track">
          {[0, 1].map((copy) => (
            <div key={copy} className="ts-foot-copy" aria-hidden={copy === 1}>
              {FOOT_RULES.flatMap((r, i) => [
                i > 0 ? <span key={`d-${r}`} className="ts-mute">·</span> : null,
                <span key={r}>{r}</span>,
              ])}
            </div>
          ))}
        </div>
      </div>
    </footer>
  )
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function TradingSystemPage() {
  const feed = useSimulatedFeed()

  const onLogout = () => {
    signOut()
    navigate('/login')
  }

  return (
    <div className="ts-shell">
      <Header feed={feed} onLogout={onLogout} />
      <NewsTicker items={feed.ticker} />

      <div className="ts-main">
        <div className="ts-cell ts-a-wallet">
          <WalletPanel wallet={feed.wallet} matrix={feed.matrix} />
        </div>

        <div className="ts-cell ts-a-midtop">
          <EdgePanel edge={feed.edge} />
          <ExitPanel exit={feed.exit} />
        </div>

        <div className="ts-cell ts-a-entangle">
          <EntanglePanel entangle={feed.entangle} />
        </div>

        <div className="ts-cell ts-a-torus">
          <TorusPanel torus={feed.torus} />
        </div>

        <div className="ts-cell ts-a-midright">
          <ScorePanel scores={feed.scores} hist={feed.scoreHist} strip={feed.scoreStrip} />
          <QuantPanel quant={feed.quant} />
        </div>

        <div className="ts-cell ts-a-river">
          <MatchRiverPanel river={feed.river} />
        </div>

        <div className="ts-cell ts-cell--row ts-a-botright">
          <LogPanel log={feed.log} />
          <TapePanel tape={feed.tape} />
        </div>
      </div>

      <FooterTicker />

      {/* signal curves from the torus swarm to the Score Ladder rows */}
      <SignalOverlay scores={feed.scores} />
    </div>
  )
}
