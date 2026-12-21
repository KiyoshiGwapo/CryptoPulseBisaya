import { useEffect, useMemo, useState } from 'react'
import { Panel } from './Panel'
import { Kv, LineChart } from './QuantLab'
import { newsRuleFor } from '../../lib/newsSignal'

/**
 * BTC 1-hour technical-analysis futures setup. Real Coinbase 1 h candles
 * (public, no keys), refreshed every 60 s. Indicators: EMA 20/50, RSI 14,
 * MACD 12/26/9, ATR 14. The live RSS news read adds one more rule (bullish,
 * bearish or neutral) so the setup uses price and news. Output is a suggested
 * setup only — no orders sent.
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

function analyse(candles, news) {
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

  // Rule 5: live RSS news read for BTC. Bullish adds +1, bearish adds -1,
  // neutral or no news adds 0, so it can tip a borderline setup but not flip it alone.
  const nr = newsRuleFor(news)
  if (nr.active) {
    score += nr.score
    reasons.unshift(`NEWS ${nr.text}`)
  }

  const side = score >= 3 ? 'LONG' : score <= -3 ? 'SHORT' : 'NO TRADE'
  const dir = side === 'LONG' ? 1 : side === 'SHORT' ? -1 : 0
  return {
    last, E20, E50, r, a, hist, score, reasons, side,
    rules: nr.active ? 5 : 4,
    nr,
    sl: dir ? last - dir * 1.5 * a : null,
    tp1: dir ? last + dir * 1.5 * a : null,
    tp2: dir ? last + dir * 3 * a : null,
    closes: closes.slice(-48),
    e20s: e20.slice(-48),
    e50s: e50.slice(-48),
  }
}

const fmt = (v) => (v == null ? '—' : v.toLocaleString('en-US', { minimumFractionDigits: 1, maximumFractionDigits: 1 }))

export function Btc1hSetup({ news, onNews }) {
  const [candles, setCandles] = useState(null)
  const [err, setErr] = useState(false)
  const [at, setAt] = useState(null)
  const ta = useMemo(() => (candles ? analyse(candles, news) : null), [candles, news])

  useEffect(() => {
    let dead = false
    const load = async () => {
      try {
        const res = await fetch(URL)
        if (!res.ok) throw new Error(res.status)
        const raw = await res.json()
        // [time, low, high, open, close, volume], newest first
        const rows = raw.map(([t, l, h, o, c]) => ({ t, l, h, o, c })).reverse()
        if (!dead && rows.length > 60) {
          setCandles(rows)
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
  const newsTone = ta?.nr.score > 0 ? 'green' : ta?.nr.score < 0 ? 'red' : 'dim'
  const newsDisplay = ta?.nr.active
    ? `${ta.nr.label} ${ta.nr.bias > 0 ? '+' : ''}${ta.nr.bias} · ${ta.nr.count} ${ta.nr.count === 1 ? 'STORY' : 'STORIES'}`
    : 'NO MATCH'

  return (
    <Panel
      title="BTC 1H TRADE SETUP"
      subtitle={`TECHNICAL ANALYSIS + NEWS · COINBASE 1 H CANDLES${at ? ` · ${at.toISOString().slice(11, 16)} UTC` : ''}`}
      badge={ta ? ta.side : err ? 'FEED ERROR' : 'LOADING'}
      badgeTone={ta ? tone : 'grey'}
      className="ts-fut-wide"
      help={[
        'Four price rules score the 1-hour BTC chart: EMA 20 against EMA 50, price against EMA 20, the MACD histogram and RSI 14. The live BTC news read adds one more rule: +1 bullish, -1 bearish, 0 neutral.',
        'A score of +3 or more means LONG, -3 or less means SHORT, and anything between is NO TRADE. Stop loss and take profits use ATR, which is the average 1-hour price range.',
        'This is a rule-based suggestion only. No order is placed. Not financial advice.',
      ]}
    >
      {!ta ? (
        <div className="ts-fut-body ts-fut-na"><p>{err ? 'Could not load Coinbase 1 h candles. Retrying every 60 s.' : 'Loading 1 h candles…'}</p></div>
      ) : (
        <div className="ts-fut-body">
          <span className="ts-kv-label">SIGNAL · SCORE {ta.score > 0 ? '+' : ''}{ta.score} / {ta.rules} · {ta.nr.active ? '4 PRICE RULES + 1 NEWS RULE' : '4 PRICE RULES · NEWS OFF'}</span>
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
            <div className="ts-lab-kv">
              <div className="ts-kv-label">NEWS READ · BTC · 5 D RSS</div>
              {ta.nr.active ? (
                <button
                  type="button"
                  className={`ts-kv-value ts-news-link ts-${newsTone}`}
                  onClick={() => onNews?.('BTC')}
                  title="Show the top headlines behind this news read"
                >
                  {newsDisplay} ▸
                </button>
              ) : (
                <span className={`ts-kv-value ts-${newsTone}`}>{newsDisplay}</span>
              )}
            </div>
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
            {ta.reasons.join(' · ')}. BLUE = CLOSE · DASHED = EMA 20 · AMBER = EMA 50 (last 48 h). NEWS RULE = age-weighted RSS sentiment for BTC (−1 bearish / 0 neutral / +1 bullish). Rule-based setup, not financial advice; no orders are placed.
          </p>
        </div>
      )}
    </Panel>
  )
}
