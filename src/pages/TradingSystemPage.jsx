import { useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { ArrowLeft, Bell, LogOut } from 'lucide-react'
import { QuantLab, FeedPill } from '../components/trading/QuantLab'
import { FuturesView } from '../components/trading/FuturesView'
import { Panel } from '../components/trading/Panel'
import { Flash, useFlash } from '../components/trading/Flash'
import { BigPrintsStrip } from '../components/trading/BigPrintsStrip'
import { SignalHistory } from '../components/trading/SignalHistory'
import { AlertsModal } from '../components/AlertsModal'
import { getAlertSnapshot, subscribeAlerts } from '../lib/alerts'
import { clearSignalHistory, evaluateSignalHistory, readSignalHistory, recordSignalSnapshot } from '../lib/signalHistory'
import { useLiveMarket } from '../hooks/useLiveMarket'
import {
  EdgeOscillatorChart,
  MonteCarloFanChart,
  QuantMetricsChart,
  TradeTapeChart,
  MatchRiverChart,
} from '../components/trading/charts'
import { TorusSwarm, SignalOverlay } from '../components/trading/TorusSwarm'
import { NewsDrivers } from '../components/trading/NewsDrivers'
import { navigate } from '../lib/router'
import { signOut, DEFAULT_USERNAME } from '../lib/auth'
import { blendScores } from '../lib/newsSignal'
import '../components/trading/trading.css'

/*
 * Trading System page. Every number on the DESK and in the QUANT LAB comes from
 * the live public market feed (src/hooks/useLiveMarket.js): BTC, ETH, SOL and
 * XRP from Coinbase (Kraken fallback) plus real 1-minute candles. Nothing is
 * simulated. Nothing is traded: the page is read-only.
 */

/* ------------------------------------------------------------------ */
/* Static layout data                                                  */
/* ------------------------------------------------------------------ */

const FOOT_NOTES = [
  'DATA · COINBASE PUBLIC FEED (KRAKEN FALLBACK)',
  'BTC · ETH · SOL · XRP',
  'READ-ONLY · NO ORDERS ARE SENT',
  '500 MS TICKS',
  'HISTORY · REAL 1-MIN CANDLES',
  'BIG PRINT ≥ $50,000',
  'NOT FINANCIAL ADVICE',
]

/* ------------------------------------------------------------------ */
/* Formatters                                                          */
/* ------------------------------------------------------------------ */

const fmtUsd0 = (v) => `$${Math.round(v).toLocaleString('en-US')}`
const fmtUsd2 = (v) => `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`
const fmtSigned = (v, d = 2) => `${v >= 0 ? '+' : ''}${v.toFixed(d)}`
const fmtPct = (v, d = 2) => (v == null ? '—' : `${v >= 0 ? '+' : ''}${v.toFixed(d)}%`)
const fmtPrice = (v) => v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })
const fmtSize = (v) => (v >= 1 ? v.toFixed(3) : v >= 0.0001 ? v.toFixed(4) : '<0.0001')
const fmtBps = (v, d = 2) => `${v.toFixed(d)} BPS`

/* ------------------------------------------------------------------ */
/* Small SVG charts                                                    */
/* ------------------------------------------------------------------ */

/** Correlation map: coins on a circle, links coloured and weighted by the real 1-min return correlation. */
function CorrelationChart({ syms, corr }) {
  const cx = 100
  const cy = 64
  const R = 40
  const pos = {}
  syms.forEach((s, i) => {
    const a = -Math.PI / 2 + (i * 2 * Math.PI) / Math.max(1, syms.length)
    pos[s] = { x: cx + R * Math.cos(a), y: cy + R * Math.sin(a) }
  })
  return (
    <svg className="ts-fill" viewBox="0 0 200 140" aria-hidden="true">
      <circle cx={cx} cy={cy} r={R + 8} fill="rgba(74,163,255,0.03)" stroke="rgba(74,163,255,0.25)" strokeWidth="1" />
      <circle cx={cx} cy={cy} r={R * 0.55} fill="none" stroke="rgba(74,163,255,0.12)" strokeWidth="1" strokeDasharray="2 4" />
      {corr.map((c) => {
        const a = pos[c.a]
        const b = pos[c.b]
        if (!a || !b) return null
        const strong = Math.abs(c.v)
        const color = c.v >= 0 ? `rgba(52,232,158,${(0.2 + strong * 0.7).toFixed(2)})` : `rgba(255,59,92,${(0.2 + strong * 0.7).toFixed(2)})`
        return (
          <g key={`${c.a}-${c.b}`}>
            <line x1={a.x} y1={a.y} x2={b.x} y2={b.y} stroke={color} strokeWidth={0.6 + strong * 2.6} />
            <text x={(a.x + b.x) / 2} y={(a.y + b.y) / 2 - 2} fill="#e8eef7" fontSize="6.5" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
              {c.v.toFixed(2)}
            </text>
          </g>
        )
      })}
      {syms.map((s) => (
        <g key={s}>
          <circle cx={pos[s].x} cy={pos[s].y} r="9" fill="#0b1424" stroke="#4aa3ff" strokeWidth="1" />
          <text x={pos[s].x} y={pos[s].y + 2.4} fill="#fff" fontSize="6.5" fontWeight="700" textAnchor="middle" fontFamily="JetBrains Mono, monospace">
            {s}
          </text>
        </g>
      ))}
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

const VIEWS = [
  { id: 'desk', label: 'DESK' },
  { id: 'futures', label: 'FUTURES', extra: ' · MEXC / BITUNIX' },
  { id: 'lab', label: 'QUANT LAB', extra: ' · 10 MODELS' },
]

function Header({ desk, feed, onLogout, view, onView, onAlerts, alertCount = 0 }) {
  const h = desk?.header
  const stats = h
    ? [
        { label: 'BTC · SPOT', value: +h.btc.toFixed(2), display: fmtUsd2(h.btc), tone: 'is-green' },
        { label: '24H', value: h.change24 == null ? 0 : +h.change24.toFixed(2), display: fmtPct(h.change24), tone: h.change24 >= 0 ? 'is-green' : 'is-red' },
        { label: 'BTC TRADES', value: h.trades, display: h.trades.toLocaleString('en-US') },
        { label: 'SPREAD', value: +h.spreadUsd.toFixed(2), display: `$${h.spreadUsd.toFixed(2)}`, tone: 'is-cyan' },
        { label: 'BUY SHARE 1M', value: +h.buyShare.toFixed(3), display: `${(h.buyShare * 100).toFixed(0)}%`, tone: h.buyShare >= 0.5 ? 'is-green' : 'is-red' },
        { label: 'REGIME', value: h.regime, display: h.regime, tone: h.regimeTone ? `is-${h.regimeTone}` : '' },
      ]
    : []
  const live = feed.state === 'live'
  return (
    <header className="ts-head">
      <button type="button" className="ts-logo" onClick={() => navigate('/')} title="Back to main page" aria-label="Back to main page">
        <ArrowLeft size={15} strokeWidth={3} />
      </button>
      <div className="ts-brand">
        <span className="ts-brand-title">QUANT // TRADING SYSTEM</span>
        <span className="ts-brand-sub">
          <span className="ts-badge ts-badge--cyan">BTC · ETH · SOL · XRP</span>
          <span className={`ts-badge ${live ? '' : 'ts-badge--amber'}`}>{live ? `LIVE · ${feed.provider}` : feed.state === 'off' ? 'OFFLINE' : 'CONNECTING'}</span>
          <span className="ts-mute">READ-ONLY · {DEFAULT_USERNAME}</span>
        </span>
      </div>

      <div className="ts-view-tabs" role="tablist" aria-label="Trading System view">
        {VIEWS.map((v) => (
          <button
            key={v.id}
            type="button"
            role="tab"
            aria-selected={view === v.id}
            className={`ts-view-tab ${view === v.id ? 'is-active' : ''}`}
            onClick={() => onView(v.id)}
          >
            {v.label}
            {v.extra && <span className="ts-tab-extra">{v.extra}</span>}
          </button>
        ))}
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
          <span className="ts-clock-time">{desk ? `${desk.clock} UTC` : '—'}</span>
        </div>
      </div>

      <button type="button" className="ts-alert-btn" onClick={onAlerts} title="Price and funding alerts" aria-label="Price and funding alerts">
        <Bell size={10} />
        <span className="ts-alert-label">ALERTS</span>
        {alertCount > 0 && <span className="ts-alert-count">{alertCount}</span>}
      </button>

      <button type="button" className="ts-logout" onClick={onLogout} title="Log out of Trading System">
        <LogOut size={10} style={{ display: 'inline', verticalAlign: '-1px', marginRight: 3 }} />
        LOG OUT
      </button>
    </header>
  )
}

function MarketTicker({ items }) {
  return (
    <div className="ts-ticker">
      <span className="ts-live-pill">● LIVE MARKET</span>
      <div className="ts-ticker-viewport">
        <div className="ts-ticker-track">
          {[0, 1].map((copy) => (
            <div key={copy} className="ts-ticker-copy" aria-hidden={copy === 1}>
              {items.map((t) => (
                <span key={`${copy}-${t.id}`} className="ts-ticker-item">
                  <b>{t.who}</b> {t.text} <span className={t.up ? 'ts-green' : 'ts-red'}>{t.value}</span>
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
        if (v == null) {
          return (
            <span key={c} className="ts-matrix-cell" style={{ background: 'rgba(255,255,255,0.04)' }}>
              —
            </span>
          )
        }
        const alpha = Math.min(0.42, 0.1 + Math.abs(v) / 60)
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

function MarketPanel({ market }) {
  const m = market
  return (
    <Panel
      title="BTC-USD"
      subtitle="SPOT · 24 H"
      badge="LIVE"
      help={[
        'This is the live BTC-USD price on Coinbase. The 24H HIGH, LOW and VOL come from the exchange 24-hour stats.',
        'The move matrix shows how far BTC, ETH, SOL and XRP moved in basis points over 10 seconds to 10 minutes. One basis point is 0.01%. Green means up, red means down, and the outlined cell is the biggest move in that row.',
      ]}
    >
      <div className="ts-row">
        <span className="ts-kv-label">LAST MID</span>
        <span className="ts-tiny ts-mute">SESSION {m.sessionTrades.toLocaleString('en-US')} TRADES</span>
      </div>
      <Flash value={+m.price.toFixed(2)} className="ts-wallet-pnl">{fmtUsd2(m.price)}</Flash>
      <div className="ts-wallet-sub">
        <span className={m.change24 >= 0 ? 'ts-green' : 'ts-red'}>
          {m.changeUsd == null ? '—' : `${m.changeUsd >= 0 ? '+' : '-'}${fmtUsd2(Math.abs(m.changeUsd))}`} ({fmtPct(m.change24)})
        </span>{' '}
        VS 24 H AGO
      </div>
      <div className="ts-wallet-stats">
        <div>
          <div className="ts-wallet-stat-label">24H HIGH</div>
          <div className="ts-wallet-stat-value">{m.high24 ? fmtUsd0(m.high24) : '—'}</div>
        </div>
        <div>
          <div className="ts-wallet-stat-label">24H LOW</div>
          <div className="ts-wallet-stat-value">{m.low24 ? fmtUsd0(m.low24) : '—'}</div>
        </div>
        <div>
          <div className="ts-wallet-stat-label">24H VOL</div>
          <div className="ts-wallet-stat-value">{m.vol24 ? `${Math.round(m.vol24).toLocaleString('en-US')} BTC` : '—'}</div>
        </div>
      </div>
      <div className="ts-matrix">
        <div className="ts-matrix-title">
          <span>▸ MOVE MATRIX · BPS · {m.matrix.cols.join(' / ')}</span>
          <span className="ts-badge ts-badge--grey">BIGGEST □</span>
        </div>
        <div className="ts-matrix-grid">
          {m.matrix.rows.map((row, r) => (
            <MatrixRow key={row.sym} row={row} r={r} selected={m.matrix.selected} />
          ))}
        </div>
      </div>
    </Panel>
  )
}

function EdgePanel({ edge }) {
  const microTone = edge.raw >= 0 ? 'green' : 'red'
  const trendTone = edge.book >= 0 ? 'green' : 'red'
  return (
    <Panel
      title="EDGE OSCILLATOR"
      subtitle="MICROPRICE · KALMAN TREND · FLOW (BTC)"
      badge="LIVE"
      badgeTone="green"
      help={[
        'Edge compares the microprice with the mid price in basis points. The microprice weights the bid and the ask by their size, so it leans toward the side with more pressure.',
        'KALMAN TREND is the gap between price and its filtered fair value. FLOW 10S is recent buying minus selling. Positive values lean bullish, negative values lean bearish.',
      ]}
      right={<Flash value={+edge.raw.toFixed(4)} className={`ts-tiny ts-${microTone}`}>{fmtBps(edge.raw, 3)}</Flash>}
    >
      <div className="ts-chart-row">
        <div className="ts-chart-wrap">
          <EdgeOscillatorChart edge={edge} />
        </div>
        <div className="ts-rail">
          <Kv label="MICROPRICE" value={+edge.raw.toFixed(4)} display={fmtBps(edge.raw, 3)} tone={microTone} />
          <Kv label="KALMAN TREND" value={+edge.book.toFixed(3)} display={fmtBps(edge.book, 2)} tone={trendTone} />
          <Kv label="FLOW 10S" value={+edge.crowd.toFixed(2)} display={fmtSigned(edge.crowd)} tone={edge.crowd >= 0 ? 'green' : 'red'} />
          <Kv label="SPREAD" value={+edge.spreadBps.toFixed(4)} display={fmtBps(edge.spreadBps, 3)} tone="amber" />
        </div>
      </div>
    </Panel>
  )
}

function ExitPanel({ exit }) {
  return (
    <Panel
      title="EXIT SIMULATOR"
      subtitle={`MONTE CARLO · 60 S · ±${exit.barrier} BPS BARRIERS`}
      badge="LIVE σ"
      badgeTone="amber"
      help={[
        'This simulation draws many 60-second BTC paths from live volatility. It shows the chance price touches the barrier above or below before 60 seconds pass.',
        'σ 60 S is the expected 60-second move in basis points. A higher number means a more volatile market and a wider spread of paths.',
      ]}
      right={<Flash value={+exit.sigma60.toFixed(2)} className="ts-tiny ts-amber">{`σ60 ${exit.sigma60.toFixed(1)} BPS`}</Flash>}
    >
      <div className="ts-chart-row">
        <div className="ts-chart-wrap">
          <MonteCarloFanChart exit={exit} />
        </div>
        <div className="ts-rail">
          <Kv label={`P(TOUCH +${exit.barrier})`} value={+exit.pTouchUp.toFixed(3)} display={`${(exit.pTouchUp * 100).toFixed(1)}%`} tone="green" />
          <Kv label={`P(TOUCH −${exit.barrier})`} value={+exit.pTouchDown.toFixed(3)} display={`${(exit.pTouchDown * 100).toFixed(1)}%`} tone="red" />
          <Kv label="σ 60 S" value={+exit.sigma60.toFixed(2)} display={fmtBps(exit.sigma60, 1)} tone="amber" />
          <Kv label="BARRIER" value={exit.barrier} display={`±${exit.barrier} BPS`} tone="dim" />
        </div>
      </div>
    </Panel>
  )
}

function CorrelationPanel({ entangle }) {
  const maxBar = Math.max(...entangle.bars, 1e-9)
  return (
    <Panel
      title="CORRELATION MAP"
      subtitle="1-MIN RETURNS · LAST HOUR"
      badge="LIVE"
      badgeTone="green"
      help={[
        'Each line joins two coins. Green means they moved together over the last hour of 1-minute candles; red means they moved apart. The number is the correlation, from -1 to +1.',
        'The amber bars show BTC volume per minute over the last 12 minutes.',
      ]}
    >
      <div className="ts-row ts-tiny ts-mute" style={{ marginBottom: 4 }}>
        <span>BTC VOLUME / MIN · LAST 12 MIN</span>
        <span className="ts-cyan">{entangle.corr.length} PAIRS</span>
      </div>
      <div className="ts-entangle-bars" aria-hidden="true">
        {entangle.bars.map((v, i) => (
          <span key={i} style={{ height: `${Math.max(4, (v / maxBar) * 100)}%` }} />
        ))}
      </div>
      <div className="ts-chart-wrap" style={{ background: '#080d17' }}>
        <CorrelationChart syms={entangle.syms} corr={entangle.corr} />
        <span className="ts-canvas-tag">GREEN = MOVE TOGETHER · NUMBER = CORRELATION</span>
      </div>
    </Panel>
  )
}

function TorusPanel({ torus }) {
  const lp = torus.lastPrint
  return (
    <Panel
      title="ORDER FLOW TORUS"
      subtitle="BTC-USD · FLASH RATE = REAL TRADE RATE · COLOUR = REAL BUY SHARE"
      badge="LIVE · VISUAL"
      badgeTone="green"
      bodyClassName="ts-panel-body--flush"
      help={[
        'This is a picture of order flow, not a price chart. Flash rate follows the real BTC trade rate, and colour follows the real buy share: green is more buying, red is more selling.',
        'The labels at the right are live tape numbers: trades per second, flow, Hawkes intensity λ, base rate μ, buy share and the volatility regime. The shape itself is decorative.',
      ]}
    >
      <div className="ts-torus-body">
        <div className="ts-torus-axis">
          <span className="is-white">TAPE</span>
          <span className="is-amber">FLOW</span>
          <span className="is-green">BUYS</span>
          <span className="is-amber">SELLS</span>
          <span className="is-cyan">λ(t)</span>
          <span className="is-white">σ</span>
          <span className="is-amber">SPREAD</span>
          <span className="is-white">BOOK</span>
        </div>
        <TorusSwarm torus={torus} />
        <div className="ts-torus-right">
          <Flash value={+torus.rate.toFixed(1)} className="ts-mute">{`${torus.rate.toFixed(1)} TRADES/S`}</Flash>
          <span>{`FLOW 10S ${fmtSigned(torus.imb10)}`}</span>
          <span className="ts-cyan">{`λ ${torus.lambda.toFixed(1)}/S`}</span>
          <span>{`μ ${torus.mu.toFixed(1)}/S`}</span>
          <Flash value={+torus.buyShare.toFixed(3)} className="ts-amber">{`BUY ${(torus.buyShare * 100).toFixed(0)}%`}</Flash>
          <span>{torus.regime}</span>
        </div>
      </div>
      <div className="ts-torus-foot">
        <div className="ts-signal-box">
          LAST BIG PRINT · BTC ·{' '}
          {lp ? (
            <>
              <span className={lp.side === 'BUY' ? 'ts-green' : 'ts-red'}>{lp.side}</span> {fmtSize(lp.size)} BTC @ {fmtPrice(lp.price)}
              <br />
              <span style={{ color: '#c99a4a' }}>
                ${Math.round(lp.notional).toLocaleString('en-US')} · {new Date(lp.t).toISOString().slice(11, 19)} UTC
              </span>
            </>
          ) : (
            <>
              NONE ≥ $50,000 YET
              <br />
              <span style={{ color: '#c99a4a' }}>WATCHING EVERY BTC-USD TRADE</span>
            </>
          )}
        </div>
        <div className="ts-agent-box">
          <i /> VOLUME 60S <Flash value={+torus.volume60.toFixed(3)} className="ts-white">{torus.volume60.toFixed(3)} BTC</Flash>{' '}
          <span className="ts-mute">SPREAD ${torus.spreadUsd.toFixed(2)}</span>
        </div>
      </div>
    </Panel>
  )
}

function ScoreRow({ row, onNews, onTake }) {
  const rowFlash = useFlash(row.score)
  const takeDir = row.score >= 65 ? 'LONG' : row.score <= 35 ? 'SHORT' : null
  const hasNews = row.newsBias != null && row.newsCoin
  const newsTone = row.newsTone === 'up' ? 'is-up' : row.newsTone === 'down' ? 'is-down' : ''
  return (
    <div className={`ts-score-row ${rowFlash}`} title={row.title}>
      <Flash value={row.score} className={`ts-score-chip ${row.tone === 'red' ? 'is-red' : row.tone === 'green' ? 'is-green' : ''}`}>
        {row.score}
      </Flash>
      <div className="ts-score-text">
        <span className="ts-score-main">{row.main}</span>
        {hasNews ? (
          <button
            type="button"
            className={`ts-score-reason ts-score-news-btn ${newsTone}`}
            onClick={() => onNews(row.newsCoin)}
            title="Show the top headlines behind this news read"
          >
            <Flash value={row.newsText} className="ts-score-news-text">
              {row.newsText}
            </Flash>
          </button>
        ) : (
          <Flash value={row.newsText} className={`ts-score-reason ${newsTone}`}>
            {row.newsText}
          </Flash>
        )}
      </div>
      <Flash value={row.side} className="ts-score-side">{row.side}</Flash>
      <span className="ts-score-gauge" style={{ '--pos': `${Math.round(row.pos)}%` }} title="Buy share of volume, last 60 s" />
      <span style={{ minWidth: 0 }}>
        <MiniSpark points={row.spark} color={row.color} />
      </span>
      <Flash value={+row.pnl.toFixed(3)} className={`ts-score-pnl ${row.pnl >= 0 ? 'ts-green' : 'ts-red'}`}>
        {`${row.pnl >= 0 ? '+' : ''}${row.pnl.toFixed(2)}%`}
      </Flash>
      <button
        type="button"
        className={`ts-score-take ${takeDir === 'LONG' ? 'is-long' : takeDir === 'SHORT' ? 'is-short' : ''}`}
        disabled={!takeDir}
        onClick={() => takeDir && onTake?.(row, takeDir)}
        title={takeDir ? `Open the paper trade form: ${takeDir} ${row.main}` : 'Score is in the neutral zone (35-65): wait for a clear signal'}
        aria-label={takeDir ? `Take ${takeDir} ${row.main} in the paper trader` : `${row.main} is neutral, no take`}
      >
        TAKE
      </button>
    </div>
  )
}

function SignalPanel({ scores, hist, histRaw, strip, onNews, onTake, onHistory, hitLabel }) {
  return (
    <Panel
      title="SIGNAL LADDER"
      subtitle="MOMENTUM z-SCORE + NEWS READ · NEWS WEIGHT UP TO 25% · 1 MIN + 5 MIN"
      badge="4 COINS · 8 SIGNALS"
      badgeTone="amber"
      className="ts-flex-score"
      right={
        <button type="button" className="ts-hit-btn" onClick={onHistory} title="Signal hit rate: did price move the called way 5 or 15 minutes later?">
          {hitLabel}
        </button>
      }
      help={[
        'Each row scores one coin and one time window from 0 to 100. 65 or more leans long (green), 35 or less leans short (red), and the middle is neutral.',
        'The score blends momentum with the live news read. PnL % is the real price move over that window. TAKE opens the paper trade form in FUTURES. HIT RATE shows how often high and low scores were right.',
      ]}
    >
      <div className="ts-score-list">
        {scores.map((row) => (
          <ScoreRow key={row.id} row={row} onNews={onNews} onTake={onTake} />
        ))}
      </div>
      <div className="ts-score-minis">
        <MiniBox title="BTC TRADES / 30 S" extra={<span className="ts-amber">{histRaw.length ? histRaw[histRaw.length - 1] : 0} NOW</span>}>
          <div className="ts-mini-bars" aria-hidden="true">
            {hist.map((h, i) => (
              <span key={i} style={{ height: `${h}%`, background: i === hist.length - 1 ? '#34e89e' : i % 2 ? '#f5a524' : '#b8781a' }} />
            ))}
          </div>
        </MiniBox>
        <MiniBox title="BTC 1M SCORE · EVERY 5 S" extra={<span className="ts-mute">{strip[strip.length - 1]} PTS</span>}>
          <div className="ts-grow-min">
            <MiniSpark points={strip.length > 1 ? strip : [strip[0], strip[0]]} color="#34e89e" />
          </div>
        </MiniBox>
      </div>
    </Panel>
  )
}

function QuantPanel({ quant }) {
  return (
    <Panel
      title="QUANT METRICS"
      subtitle="BTC / USD · 1-MIN CANDLES · EMA 8 / 21"
      badge="COINBASE"
      badgeTone="cyan"
      className="ts-flex-quant"
      help={[
        'One candle is one real minute of BTC-USD. Green candles closed higher than they opened; red candles closed lower. The thin lines are the candle wicks: the high and the low of that minute.',
        'The two lines are the 8 and 21 period EMAs, which are averages that follow price. Price above both with the lines rising means momentum is positive.',
      ]}
    >
      <div className="ts-chart-wrap">
        <QuantMetricsChart quant={quant} />
      </div>
    </Panel>
  )
}

function FlowRiverPanel({ river }) {
  return (
    <Panel
      title="FLOW RIVER"
      subtitle="BTC-USD TRADES · 500 MS BARS"
      badge="LIVE"
      badgeTone="green"
      help={[
        'Each bar is 500 milliseconds of real BTC trades. Blue is buying volume and amber is selling volume. Bar height is total volume, and the small notch is the biggest single trade in that bar.',
        'MID is the live mid price. The small boxes below show buy share over the last minute, the spread, and volume over 60 seconds.',
      ]}
    >
      <div className="ts-row ts-tiny ts-mute" style={{ marginBottom: 3 }}>
        <span>
          TICK <Flash value={river.tick} className="ts-mute">{river.tick.toLocaleString('en-US')}</Flash> · 500 MS · BLUE BUY / AMBER SELL
        </span>
        <span>
          TRADES/S <Flash value={+river.tradesPerSec.toFixed(1)} className="ts-mute">{river.tradesPerSec.toFixed(1)}</Flash> ·{' '}
          <span className="ts-green">BUYS {river.buysPerSec.toFixed(1)}</span> · <span className="ts-red">SELLS {river.sellsPerSec.toFixed(1)}</span>
        </span>
      </div>
      <div className="ts-river-canvas">
        <MatchRiverChart river={river} />
      </div>
      <div className="ts-river-labels">
        <span>VOLUME / TICK</span>
        <span>SPREAD ${river.spreadUsd.toFixed(2)}</span>
        <span>MID</span>
        <Flash value={+river.mid.toFixed(2)} className="ts-mute">{fmtPrice(river.mid)}</Flash>
        <span>NOW</span>
      </div>
      <div className="ts-river-minis">
        <MiniBox title="BUY SHARE · 5 S" extra={<Flash value={Math.round(river.buySharePct)} className="ts-green">{Math.round(river.buySharePct)}% 1M</Flash>}>
          <div className="ts-meter" aria-hidden="true">
            {river.meter.map((h, i) => (
              <span key={i} style={{ height: `${h}%` }} />
            ))}
          </div>
        </MiniBox>
        <MiniBox title="SPREAD · 500 MS" extra={<span className="ts-amber">MAX {river.noiseMax.toFixed(3)} BPS</span>}>
          <div className="ts-grow-min">{river.noise.length > 1 && <NoiseChart data={river.noise} />}</div>
        </MiniBox>
        <MiniBox title="VOL 60 S" extra={<Flash value={+river.volume60.toFixed(3)} className="ts-cyan">{river.volume60.toFixed(3)} BTC</Flash>}>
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
    <Panel
      title="EVENT LOG"
      subtitle="BIG PRINTS · REGIME · BURSTS · SPREAD · HIGHS"
      badge="LIVE"
      badgeTone="green"
      className="ts-grow-1"
      help={[
        'A live log of real market events, newest first. PRINTS are single trades of $50,000 or more. REGIME shows when the volatility state changed and held for 5 seconds.',
        'BURST means trading is much busier than normal. SPREAD means the gap between bid and ask jumped. HIGH and LOW mark new session highs and lows.',
      ]}
    >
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
    <Panel
      title="TRADE TAPE"
      subtitle="EVERY BTC-USD PRINT"
      badge="LIVE"
      badgeTone="green"
      className="ts-grow-2"
      help={[
        'Every real BTC-USD trade on Coinbase, newest first. PRICE is the trade price, SIZE is the amount in BTC, and SIDE is whether a buyer or a seller started the trade.',
        'The line chart shows recent trade prices with dots on each print. Green dots are buys and red dots are sells.',
      ]}
    >
      <div className="ts-tape">
        <div className="ts-tape-chart">{tape.rows.length > 0 && <TradeTapeChart tape={tape} />}</div>
        <div className="ts-tape-table">
          <div className="ts-tape-head">
            <span>PRICE</span>
            <span>SIZE</span>
            <span>SIDE</span>
          </div>
          {tape.rows.map((r) => (
            <div key={r.id} className={`ts-tape-row ${r.fresh ? 'is-fresh' : ''}`}>
              <span>{fmtPrice(r.px)}</span>
              <span>{fmtSize(r.sz)}</span>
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
              {FOOT_NOTES.flatMap((r, i) => [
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

function Waiting({ feed }) {
  return (
    <div className="ts-lab ts-lab--empty">
      <div className="ts-lab-waiting">
        <FeedPill feed={feed} />
        <p>Waiting for the first real prices. Every panel starts as soon as the live feed sends data.</p>
      </div>
    </div>
  )
}

/* ------------------------------------------------------------------ */
/* Viewport fit                                                        */
/* ------------------------------------------------------------------ */

// Layout breakpoints shared with trading.css: below 1101 px wide or 681 px
// tall the page scrolls; above that it fits the screen. On big monitors
// (over 1600 x 900) the whole dashboard is scaled up so text and visuals stay
// readable instead of shrinking in a corner.
const FIT_MIN_W = 1101
const FIT_MIN_H = 681
const FIT_W = 1600
const FIT_H = 900
const FIT_MAX = 2.4

function getFitScale() {
  const w = window.innerWidth
  const h = window.innerHeight
  if (w < FIT_MIN_W || h < FIT_MIN_H) return 1
  return Math.min(FIT_MAX, Math.max(1, Math.min(w / FIT_W, h / FIT_H)))
}

function useFitScale() {
  const [scale, setScale] = useState(getFitScale)
  useEffect(() => {
    const onResize = () => setScale(getFitScale())
    window.addEventListener('resize', onResize)
    onResize()
    return () => window.removeEventListener('resize', onResize)
  }, [])
  return scale
}

/* ------------------------------------------------------------------ */
/* Page                                                                */
/* ------------------------------------------------------------------ */

export function TradingSystemPage() {
  const { desk, lab, feed, newsSignals } = useLiveMarket()
  const [view, setView] = useState('desk')
  const [newsCoin, setNewsCoin] = useState(null)
  const [sigHist, setSigHist] = useState(() => readSignalHistory())
  const [histOpen, setHistOpen] = useState(false)
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [alertPrefill, setAlertPrefill] = useState(null)
  const [alertSeq, setAlertSeq] = useState(0)
  const [prefill, setPrefill] = useState(null)
  const alertState = useSyncExternalStore(subscribeAlerts, getAlertSnapshot)
  const scale = useFitScale()
  // Momentum ladder + the live RSS news read (news weight: 0-25%, set by read strength).
  const scores = useMemo(() => blendScores(desk?.scores, newsSignals), [desk?.scores, newsSignals])

  // Save one Signal Ladder sample every 15 s (prices + scores) to build the hit rate.
  useEffect(() => {
    if (!desk || !scores) return
    const next = recordSignalSnapshot(Date.now(), desk.spot, scores)
    if (!next) return
    setSigHist((prev) => (prev.length === next.length && prev[prev.length - 1]?.t === next[next.length - 1]?.t ? prev : next))
  }, [desk, scores])

  const sigEval = useMemo(() => evaluateSignalHistory(sigHist), [sigHist])
  const n5 = sigEval.overall.n['5m']
  const hitLabel = n5 >= 3 ? `HIT 5M ${Math.round((sigEval.overall.hits['5m'] / n5) * 100)}% ▸` : 'HIT RATE ▸'

  const openAlerts = () => {
    setAlertPrefill(null)
    setAlertSeq((n) => n + 1)
    setAlertsOpen(true)
  }
  const onFundingAlert = (p) => {
    setAlertPrefill({
      kind: 'funding',
      coin: p.coin,
      exchange: p.exchange,
      value: p.fundingPct != null && Number.isFinite(Number(p.fundingPct)) ? Number(Number(p.fundingPct).toFixed(4)) : 0.05,
      above: true,
    })
    setAlertSeq((n) => n + 1)
    setAlertsOpen(true)
  }
  const onTake = (row, dir) => {
    const coin = String(row.id || '').split('-')[0]
    setPrefill({ coin, side: dir === 'LONG' ? 'long' : 'short', label: row.main, score: row.score, at: Date.now() })
    setView('futures')
  }
  const clearHistory = () => {
    clearSignalHistory()
    setSigHist([])
  }

  const onLogout = () => {
    signOut()
    navigate('/login')
  }

  let body
  if (view === 'lab') body = <QuantLab snap={lab} feed={feed} />
  else if (view === 'futures')
    body = <FuturesView spot={desk?.spot} newsSignals={newsSignals} onNews={setNewsCoin} prefill={prefill} onFundingAlert={onFundingAlert} />
  else if (!desk) body = <Waiting feed={feed} />
  else
    body = (
      <div className="ts-main">
        <div className="ts-cell ts-a-wallet">
          <MarketPanel market={desk.market} />
        </div>

        <div className="ts-cell ts-a-midtop">
          <EdgePanel edge={desk.edge} />
          <ExitPanel exit={desk.exit} />
        </div>

        <div className="ts-cell ts-a-entangle">
          <CorrelationPanel entangle={desk.entangle} />
        </div>

        <div className="ts-cell ts-a-torus">
          <TorusPanel torus={desk.torus} />
        </div>

        <div className="ts-cell ts-a-midright">
          <SignalPanel
            scores={scores}
            hist={desk.scoreHist}
            histRaw={desk.scoreHistRaw}
            strip={desk.scoreStrip}
            onNews={setNewsCoin}
            onTake={onTake}
            onHistory={() => setHistOpen(true)}
            hitLabel={hitLabel}
          />
          <QuantPanel quant={desk.quant} />
        </div>

        <div className="ts-cell ts-a-river">
          <FlowRiverPanel river={desk.river} />
        </div>

        <div className="ts-cell ts-cell--row ts-a-botright">
          <LogPanel log={desk.log} />
          <TapePanel tape={desk.tape} />
        </div>
      </div>
    )

  return (
    <div className="ts-shell">
      <div
        className="ts-frame"
        style={scale > 1 ? { width: `${100 / scale}%`, height: `${100 / scale}%`, transform: `scale(${scale})` } : undefined}
      >
        <Header
          desk={desk}
          feed={feed}
          onLogout={onLogout}
          view={view}
          onView={setView}
          onAlerts={openAlerts}
          alertCount={alertState.alerts.length}
        />
        <MarketTicker items={desk ? desk.ticker : []} />
        {view === 'desk' && desk && <BigPrintsStrip prints={desk.bigPrints} />}

        {body}

        <FooterTicker />

        {/* signal curves from the torus to the Signal Ladder rows when real scores change */}
        {view === 'desk' && desk && <SignalOverlay scores={scores} />}

        <NewsDrivers
          coin={newsCoin}
          news={newsCoin ? newsSignals?.symbols?.[newsCoin] : null}
          onClose={() => setNewsCoin(null)}
        />

        <SignalHistory open={histOpen} onClose={() => setHistOpen(false)} evalResult={sigEval} onClear={clearHistory} />
        <AlertsModal key={alertSeq} open={alertsOpen} prefill={alertPrefill} onClose={() => setAlertsOpen(false)} />
      </div>
    </div>
  )
}
