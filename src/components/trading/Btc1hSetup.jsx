import { useEffect, useState } from 'react'
import { Panel } from './Panel'
import { Kv, LineChart } from './QuantLab'

/**
 * BTC 1-hour technical-analysis futures setup. Real Coinbase 1 h candles
 * (public, no keys), refreshed every 60 s. Indicators: EMA 20/50, RSI 14,
 * MACD 12/26/9, ATR 14. Output is a suggested setup only — no orders sent.
 */

const URL = 'https://api.exchange.coinbase.com/products/BTC-USD/candles?granularity=3600'

function ema(vals, n) {
  const k = 2 / (n + 1)
  const out = []
  vals.forEach((v, i) => out.push(i === 0 ? v : v * k + out[i - 1] * (1 - k)))
  return out
}

function rsi(closes, n = 14) {
  let g = 0
  let l = 0
  for (let i = 1; i <= n; i++) {
    const d = closes[i] - closes[i - 1]
    if (d > 0) g += d
    else l -= d
  }
  g /= n
  l /= n
  for (let i = n + 1; i < closes.length; i++) {
    const d = closes[i] - closes[i - 1]
    g = (g * (n - 1) + Math.max(d, 0)) / n
    l = (l * (n - 1) + Math.max(-d, 0)) / n
  }
  return l === 0 ? 100 : 100 - 100 / (1 + g / l)
}

function atr(c, n = 14) {
  const tr = c.slice(1).map((k, i) => Math.max(k.h - k.l, Math.abs(k.h - c[i].c), Math.abs(k.l - c[i].c)))
  let a = tr.slice(0, n).reduce((s, v) => s + v, 0) / n
  for (let i = n; i < tr.length; i++) a = (a * (n - 1) + tr[i]) / n
  return a
}

function analyse(candles) {
  const closes = candles.map((k) => k.c)
  const last = closes[closes.length - 1]
  const e20 = ema(closes, 20)
  const e50 = ema(closes, 50)
  const m12 = ema(closes, 12)
  const m26 = ema(closes, 26)
  const macd = m12.map((v, i) => v - m26[i])
  const sig = ema(macd, 9)
  const hist = macd[macd.length - 1] - sig[sig.length - 1]
  const r = rsi(closes)
  const a = atr(candles)
  const E20 = e20[e20.length - 1]
  const E50 = e50[e50.length - 1]

  let score = 0
  const reasons = []
  if (E20 > E50) { score++; reasons.push('EMA 20 ABOVE EMA 50') } else { score--; reasons.push('EMA 20 BELOW EMA 50') }
  if (last > E20) { score++; reasons.push('PRICE ABOVE EMA 20') } else { score--; reasons.push('PRICE BELOW EMA 20') }
  if (hist > 0) { score++; reasons.push('MACD HISTOGRAM POSITIVE') } else { score--; reasons.push('MACD HISTOGRAM NEGATIVE') }
  if (r > 55 && r < 70) { score++; reasons.push(`RSI ${r.toFixed(0)} BULLISH`) }
  else if (r < 45 && r > 30) { score--; reasons.push(`RSI ${r.toFixed(0)} BEARISH`) }
  else reasons.push(r >= 70 ? `RSI ${r.toFixed(0)} OVERBOUGHT` : r <= 30 ? `RSI ${r.toFixed(0)} OVERSOLD` : `RSI ${r.toFixed(0)} NEUTRAL`)

  const side = score >= 3 ? 'LONG' : score <= -3 ? 'SHORT' : 'NO TRADE'
  const dir = side === 'LONG' ? 1 : side === 'SHORT' ? -1 : 0
  return {
    last, E20, E50, r, a, hist, score, reasons, side,
    sl: dir ? last - dir * 1.5 * a : null,
    tp1: dir ? last + dir * 1.5 * a : null,
    tp2: dir ? last + dir * 3 * a : null,
    closes: closes.slice(-48),
    e20s: e20.slice(-48),
    e50s: e50.slice(-48),
  }
}

const fmt = (v) => (v == null ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }))

export function Btc1hSetup() {
  const [ta, setTa] = useState(null)
  const [err, setErr] = useState(false)
  const [at, setAt] = useState(null)

  useEffect(() => {
    let dead = false
    const load = async () => {
      try {
        const res = await fetch(URL)
        if (!res.ok) throw new Error(res.status)
        const raw = await res.json()
        // [time, low, high, open, close, volume], newest first
        const candles = raw.map(([t, l, h, o, c]) => ({ t, l, h, o, c })).reverse()
        if (!dead && candles.length > 60) {
          setTa(analyse(candles))
          setErr(false)
          setAt(new Date())
        }
      } catch {
        if (!dead) setErr(true)
      }
    }
    load()
    const id = setInterval(load, 60_000)
    return () => {
      dead = true
      clearInterval(id)
    }
  }, [])

  const tone = ta?.side === 'LONG' ? 'green' : ta?.side === 'SHORT' ? 'red' : 'grey'
  return (
    <Panel
      title="BTC 1H TRADE SETUP"
      subtitle={`TECHNICAL ANALYSIS · COINBASE 1 H CANDLES${at ? ` · ${at.toISOString().slice(11, 16)} UTC` : ''}`}
      badge={ta ? ta.side : err ? 'FEED ERROR' : 'LOADING'}
      badgeTone={ta ? tone : 'grey'}
      className="ts-fut-wide"
    >
      {!ta ? (
        <div className="ts-fut-body ts-fut-na"><p>{err ? 'Could not load Coinbase 1 h candles. Retrying every 60 s.' : 'Loading 1 h candles…'}</p></div>
      ) : (
        <div className="ts-fut-body">
          <span className="ts-kv-label">SIGNAL · SCORE {ta.score > 0 ? '+' : ''}{ta.score} / 4</span>
          <span className={`ts-fut-big ts-${tone === 'grey' ? 'dim' : tone}`}>{ta.side === 'NO TRADE' ? 'NO TRADE · WAIT' : `${ta.side} BTC PERP`}</span>
          <div className="ts-fut-kvs">
            <Kv label="ENTRY (LAST 1H CLOSE)" value={ta.last} display={fmt(ta.last)} tone="cyan" />
            <Kv label="STOP LOSS · 1.5 ATR" value={ta.sl} display={fmt(ta.sl)} tone="red" />
            <Kv label="TAKE PROFIT 1 · 1.5 ATR" value={ta.tp1} display={fmt(ta.tp1)} tone="green" />
            <Kv label="TAKE PROFIT 2 · 3 ATR" value={ta.tp2} display={fmt(ta.tp2)} tone="green" />
            <Kv label="EMA 20 / 50" value={ta.E20} display={`${fmt(ta.E20)} / ${fmt(ta.E50)}`} tone="dim" />
            <Kv label="RSI 14" value={ta.r} display={ta.r.toFixed(1)} tone={ta.r >= 50 ? 'green' : 'red'} />
            <Kv label="MACD HIST" value={ta.hist} display={ta.hist.toFixed(1)} tone={ta.hist >= 0 ? 'green' : 'red'} />
            <Kv label="ATR 14 (1H)" value={ta.a} display={fmt(ta.a)} tone="amber" />
          </div>
          <div className="ts-fut-spark">
            <LineChart
              lines={[
                { data: ta.e50s, color: 'rgba(245,165,36,0.8)', width: 1 },
                { data: ta.e20s, color: 'rgba(232,238,247,0.55)', width: 1, dash: '3 3' },
                { data: ta.closes, color: '#4aa3ff', width: 1.5, glow: true },
              ]}
            />
          </div>
          <p className="ts-fut-note">
            {ta.reasons.join(' · ')}. BLUE = CLOSE · DASHED = EMA 20 · AMBER = EMA 50 (last 48 h). Rule-based setup, not financial advice; no orders are placed.
          </p>
        </div>
      )}
    </Panel>
  )
}
