import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { Download, Share2, X } from 'lucide-react'
import { coinColor, coinTicker } from '../lib/colors'
import { fmtPrice } from '../lib/format'
import './alerts.css'

/**
 * Share card: draws one 1200 x 675 PNG on a canvas from the coin's live stats
 * and its top matching headline. Nothing is uploaded; the image is made in
 * the browser and can be downloaded or sent with the native share sheet.
 */

const W = 1200
const H = 675
const LIME = '#c9f64f'
const ROSE = '#fb7185'

function hexToRgba(hex, alpha) {
  const h = String(hex || '').replace('#', '')
  if (h.length !== 6) return `rgba(201,246,79,${alpha})`
  const n = parseInt(h, 16)
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`
}

function roundRect(ctx, x, y, w, h, r) {
  const rr = Math.min(r, w / 2, h / 2)
  ctx.beginPath()
  ctx.moveTo(x + rr, y)
  ctx.arcTo(x + w, y, x + w, y + h, rr)
  ctx.arcTo(x + w, y + h, x, y + h, rr)
  ctx.arcTo(x, y + h, x, y, rr)
  ctx.arcTo(x, y, x + w, y, rr)
  ctx.closePath()
}

const signedPct = (v) => (v == null || !Number.isFinite(v) ? '—' : `${v >= 0 ? '+' : '-'}${Math.abs(v).toFixed(2)}%`)

function bigMoney(v) {
  if (v == null || !Number.isFinite(v)) return '—'
  if (v >= 1e9) return `$${(v / 1e9).toFixed(2)}B`
  if (v >= 1e6) return `$${(v / 1e6).toFixed(2)}M`
  return `$${Math.round(v).toLocaleString('en-US')}`
}

function agoText(ts) {
  if (!ts) return 'RECENT'
  const m = Math.max(1, Math.round((Date.now() - ts) / 60000))
  if (m < 60) return `${m} MIN AGO`
  if (m < 48 * 60) return `${Math.round(m / 60)} H AGO`
  return `${Math.round(m / 1440)} D AGO`
}

function wrapLines(ctx, text, maxWidth, maxLines) {
  const words = String(text || '').trim().split(/\s+/)
  const lines = []
  let line = ''
  let i = 0
  for (; i < words.length; i++) {
    const t = line ? `${line} ${words[i]}` : words[i]
    if (ctx.measureText(t).width <= maxWidth) {
      line = t
      continue
    }
    if (!line) {
      lines.push(words[i])
      line = ''
      continue
    }
    lines.push(line)
    line = words[i]
    if (lines.length === maxLines) break
  }
  if (lines.length < maxLines && line) {
    lines.push(line)
    line = ''
  }
  if (line || i < words.length) {
    let last = lines[maxLines - 1] || ''
    while (last && ctx.measureText(`${last}…`).width > maxWidth) last = last.replace(/\s*\S+$/, '')
    lines[maxLines - 1] = `${last}…`
  }
  return lines.slice(0, maxLines)
}

function topStory(news, coin) {
  const now = Date.now()
  const sym = String(coin.symbol || '').toUpperCase()
  const symRe = new RegExp(`\\b${sym}\\b`, 'i')
  const nameRe = coin.name ? new RegExp(String(coin.name).replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i') : null
  const pool = (news || [])
    .filter((n) => n && n.title && Number.isFinite(n.publishedAt) && n.publishedAt > now - 7 * 24 * 3600000 && n.publishedAt <= now + 3600000)
    .filter((n) => (n.assets || n.tags || []).includes(sym) || symRe.test(n.title) || (nameRe && nameRe.test(n.title)))
  if (!pool.length) return null
  const fresh = pool.filter((n) => n.publishedAt > now - 48 * 3600000)
  const list = fresh.length ? fresh : pool
  list.sort((a, b) => (b.impact ? 1 : 0) - (a.impact ? 1 : 0) || b.publishedAt - a.publishedAt)
  return list[0]
}

function drawCard(coin, story, stamp) {
  const color = coin.color || coinColor(coin.symbol)
  const canvas = document.createElement('canvas')
  canvas.width = W
  canvas.height = H
  const ctx = canvas.getContext('2d')
  if (!ctx) return canvas

  // background + soft glows
  const bg = ctx.createLinearGradient(0, 0, W, H)
  bg.addColorStop(0, '#070a12')
  bg.addColorStop(0.55, '#0b1220')
  bg.addColorStop(1, '#0e1b30')
  ctx.fillStyle = bg
  ctx.fillRect(0, 0, W, H)
  let g = ctx.createRadialGradient(1030, 40, 0, 1030, 40, 560)
  g.addColorStop(0, 'rgba(201,246,79,0.17)')
  g.addColorStop(1, 'rgba(201,246,79,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  g = ctx.createRadialGradient(60, 660, 0, 60, 660, 460)
  g.addColorStop(0, 'rgba(94,234,212,0.12)')
  g.addColorStop(1, 'rgba(94,234,212,0)')
  ctx.fillStyle = g
  ctx.fillRect(0, 0, W, H)
  ctx.strokeStyle = 'rgba(255,255,255,0.1)'
  ctx.lineWidth = 2
  roundRect(ctx, 20, 20, W - 40, H - 40, 26)
  ctx.stroke()

  // brand
  roundRect(ctx, 58, 52, 40, 40, 11)
  ctx.fillStyle = LIME
  ctx.fill()
  ctx.fillStyle = '#05070a'
  ctx.font = '800 24px Sora, Inter, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText('C', 78, 74)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 25px Sora, Inter, sans-serif'
  ctx.fillText('CryptoPulse', 112, 71)
  ctx.fillStyle = LIME
  ctx.font = '700 12px "JetBrains Mono", monospace'
  ctx.fillText('B I S A Y A', 113, 91)
  ctx.textAlign = 'right'
  ctx.fillStyle = 'rgba(232,238,247,0.55)'
  ctx.font = '600 13px "JetBrains Mono", monospace'
  ctx.fillText('LIVE MARKET CARD', W - 58, 66)
  ctx.fillStyle = 'rgba(232,238,247,0.35)'
  ctx.font = '500 12px "JetBrains Mono", monospace'
  ctx.fillText(stamp, W - 58, 88)
  ctx.textAlign = 'left'

  // coin chip + name
  roundRect(ctx, 58, 136, 64, 64, 16)
  ctx.fillStyle = hexToRgba(color, 0.18)
  ctx.fill()
  ctx.strokeStyle = hexToRgba(color, 0.55)
  ctx.lineWidth = 2
  ctx.stroke()
  ctx.fillStyle = color
  ctx.font = '800 22px Sora, Inter, sans-serif'
  ctx.textAlign = 'center'
  ctx.textBaseline = 'middle'
  ctx.fillText(coinTicker(coin.symbol), 90, 169)
  ctx.textAlign = 'left'
  ctx.textBaseline = 'alphabetic'
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 38px Sora, Inter, sans-serif'
  ctx.fillText(coin.name || coin.symbol, 142, 168)
  ctx.fillStyle = 'rgba(232,238,247,0.55)'
  ctx.font = '600 16px "JetBrains Mono", monospace'
  ctx.fillText(`${coin.symbol} · USD · RANK #${coin.rank ?? '—'}`, 143, 196)

  // price + 24 h pill
  ctx.fillStyle = '#ffffff'
  ctx.font = '700 74px "JetBrains Mono", monospace'
  const priceTxt = fmtPrice(coin.price)
  ctx.fillText(priceTxt, 56, 300)
  const priceW = ctx.measureText(priceTxt).width
  const up = (coin.change24h ?? 0) >= 0
  const pillTxt = `${signedPct(coin.change24h)} 24H`
  ctx.font = '700 18px "JetBrains Mono", monospace'
  const pillW = ctx.measureText(pillTxt).width + 30
  const pillX = Math.min(W - 62 - pillW, 58 + priceW + 22)
  if (pillX > 58 + priceW + 8) {
    roundRect(ctx, pillX, 254, pillW, 42, 12)
    ctx.fillStyle = up ? 'rgba(201,246,79,0.16)' : 'rgba(251,113,133,0.16)'
    ctx.fill()
    ctx.strokeStyle = up ? 'rgba(201,246,79,0.5)' : 'rgba(251,113,133,0.5)'
    ctx.lineWidth = 1.5
    ctx.stroke()
    ctx.fillStyle = up ? LIME : ROSE
    ctx.fillText(pillTxt, pillX + 15, 282)
  }

  // stats row
  const stats = [
    ['1 HOUR', signedPct(coin.change1h)],
    ['7 DAYS', signedPct(coin.change7d)],
    ['MARKET CAP', bigMoney(coin.marketCap)],
    ['VOLUME 24 H', bigMoney(coin.volume24h)],
  ]
  stats.forEach(([label, val], i) => {
    const x = 58 + i * 172
    ctx.fillStyle = 'rgba(232,238,247,0.45)'
    ctx.font = '600 11px "JetBrains Mono", monospace'
    ctx.fillText(label, x, 362)
    ctx.fillStyle = '#e8eef7'
    ctx.font = '700 20px "JetBrains Mono", monospace'
    ctx.fillText(val, x, 392)
  })

  // 7 day sparkline panel
  const bx = 768
  const by = 132
  const bw = 374
  const bh = 190
  roundRect(ctx, bx, by, bw, bh, 16)
  ctx.fillStyle = 'rgba(9,14,24,0.72)'
  ctx.fill()
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'
  ctx.lineWidth = 1.5
  ctx.stroke()
  ctx.fillStyle = 'rgba(232,238,247,0.45)'
  ctx.font = '600 11px "JetBrains Mono", monospace'
  ctx.fillText('LAST 7 DAYS', bx + 16, by + 26)
  const spark = (coin.sparkline || []).map(Number).filter(Number.isFinite)
  if (spark.length > 1) {
    const lo = Math.min(...spark)
    const hi = Math.max(...spark)
    const span = hi - lo || 1
    const x0 = bx + 16
    const x1 = bx + bw - 16
    const y0 = by + 44
    const y1 = by + bh - 32
    const px = (i) => x0 + (i / (spark.length - 1)) * (x1 - x0)
    const py = (v) => y1 - ((v - lo) / span) * (y1 - y0)
    const lineColor = up ? LIME : ROSE
    ctx.beginPath()
    spark.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v))))
    ctx.lineTo(x1, y1 + 10)
    ctx.lineTo(x0, y1 + 10)
    ctx.closePath()
    const fg = ctx.createLinearGradient(0, y0, 0, y1)
    fg.addColorStop(0, hexToRgba(lineColor, 0.3))
    fg.addColorStop(1, hexToRgba(lineColor, 0))
    ctx.fillStyle = fg
    ctx.fill()
    ctx.beginPath()
    spark.forEach((v, i) => (i ? ctx.lineTo(px(i), py(v)) : ctx.moveTo(px(i), py(v))))
    ctx.strokeStyle = lineColor
    ctx.lineWidth = 3
    ctx.lineJoin = 'round'
    ctx.lineCap = 'round'
    ctx.stroke()
    ctx.beginPath()
    ctx.arc(px(spark.length - 1), py(spark[spark.length - 1]), 5, 0, Math.PI * 2)
    ctx.fillStyle = '#ffffff'
    ctx.fill()
    ctx.fillStyle = 'rgba(232,238,247,0.42)'
    ctx.font = '500 10.5px "JetBrains Mono", monospace'
    ctx.fillText(`LOW ${fmtPrice(lo)}`, x0, by + bh - 10)
    ctx.textAlign = 'right'
    ctx.fillText(`HIGH ${fmtPrice(hi)}`, x1, by + bh - 10)
    ctx.textAlign = 'left'
  }

  // divider
  ctx.strokeStyle = 'rgba(255,255,255,0.08)'
  ctx.lineWidth = 1.5
  ctx.beginPath()
  ctx.moveTo(58, 426)
  ctx.lineTo(W - 58, 426)
  ctx.stroke()

  // top story
  ctx.fillStyle = 'rgba(232,238,247,0.45)'
  ctx.font = '600 11px "JetBrains Mono", monospace'
  ctx.fillText('TOP STORY', 58, 458)
  if (story) {
    const mood =
      story.sentiment === 'long' ? ['BULLISH', LIME] : story.sentiment === 'short' ? ['BEARISH', ROSE] : ['NEUTRAL', '#94a3b8']
    ctx.font = '700 11px "JetBrains Mono", monospace'
    const mw = ctx.measureText(mood[0]).width + 20
    roundRect(ctx, 58 + 92, 443, mw, 22, 7)
    ctx.fillStyle = hexToRgba(mood[1], 0.14)
    ctx.fill()
    ctx.strokeStyle = hexToRgba(mood[1], 0.5)
    ctx.lineWidth = 1
    ctx.stroke()
    ctx.fillStyle = mood[1]
    ctx.fillText(mood[0], 58 + 92 + 10, 458)
    ctx.fillStyle = '#ffffff'
    ctx.font = '600 22px Inter, sans-serif'
    const lines = wrapLines(ctx, story.title, W - 116, 3)
    lines.forEach((ln, i) => ctx.fillText(ln, 58, 498 + i * 30))
    ctx.fillStyle = 'rgba(232,238,247,0.45)'
    ctx.font = '600 12px "JetBrains Mono", monospace'
    ctx.fillText(`${story.source || ''} · ${agoText(story.publishedAt)}${story.impact ? ' · HIGH IMPACT' : ''}`, 58, 498 + lines.length * 30 + 2)
  } else {
    ctx.fillStyle = 'rgba(232,238,247,0.7)'
    ctx.font = '500 18px Inter, sans-serif'
    ctx.fillText('No matching headline for this coin yet.', 58, 494)
  }

  // footer
  ctx.fillStyle = 'rgba(232,238,247,0.35)'
  ctx.font = '500 11px "JetBrains Mono", monospace'
  ctx.fillText('LIVE DATA FROM PUBLIC MARKET FEEDS · NOT FINANCIAL ADVICE', 58, 638)
  return canvas
}

export function ShareCard({ coin, news, onClose }) {
  const initial = useRef(null)
  if (!initial.current) initial.current = { coin, news }
  const closeRef = useRef(onClose)
  closeRef.current = onClose
  const [url, setUrl] = useState(null)
  const [blob, setBlob] = useState(null)
  const [msg, setMsg] = useState('')

  useEffect(() => {
    const onKey = (e) => {
      if (e.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  useEffect(() => {
    let dead = false
    let objUrl = null
    const run = async () => {
      try {
        if (document.fonts?.ready) await document.fonts.ready
      } catch {
        /* font loading not supported */
      }
      if (dead) return
      const { coin: c, news: n } = initial.current
      const stamp = `${new Date().toISOString().slice(0, 16).replace('T', ' ')} UTC`
      const canvas = drawCard(c, topStory(n, c), stamp)
      const out = await new Promise((res) => canvas.toBlob(res, 'image/png'))
      if (dead || !out) return
      objUrl = URL.createObjectURL(out)
      setBlob(out)
      setUrl(objUrl)
    }
    run()
    return () => {
      dead = true
      if (objUrl) URL.revokeObjectURL(objUrl)
    }
  }, [])

  const c = initial.current.coin

  const download = () => {
    if (!url) return
    const a = document.createElement('a')
    a.href = url
    a.download = `cryptopulse-${String(c.symbol).toLowerCase()}-${new Date().toISOString().slice(0, 10)}.png`
    document.body.appendChild(a)
    a.click()
    a.remove()
  }

  const share = async () => {
    setMsg('')
    if (!blob) return
    try {
      const file = new File([blob], `cryptopulse-${String(c.symbol).toLowerCase()}.png`, { type: 'image/png' })
      if (navigator.canShare?.({ files: [file] })) {
        await navigator.share({ files: [file], title: `${c.name} · CryptoPulse Bisaya`, text: `${c.name} ${fmtPrice(c.price)} · live crypto markets` })
        return
      }
      setMsg('This browser cannot share files. Use DOWNLOAD PNG instead.')
    } catch (err) {
      if (err?.name !== 'AbortError') setMsg('Share was blocked. Use DOWNLOAD PNG instead.')
    }
  }

  return createPortal(
    <div
      className="ac-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`Share card for ${c.name}`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="ac-card">
        <header className="ac-head">
          <span className="ac-title">SHARE CARD · {c.symbol}</span>
          <span className="ac-sub">LIVE STATS + TOP HEADLINE · PNG 1200 × 675</span>
          <button type="button" className="ac-close" onClick={onClose} title="Close (Esc)" aria-label="Close share card">
            <X size={15} />
          </button>
        </header>
        <div className="ac-body">
          {url ? (
            <img className="ac-share-preview" src={url} alt={`Share card for ${c.name}`} />
          ) : (
            <p className="ac-empty">Drawing the card from live data…</p>
          )}
          <div className="ac-share-actions">
            <button type="button" className="ac-btn is-add" onClick={download} disabled={!url}>
              <Download size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
              DOWNLOAD PNG
            </button>
            <button type="button" className="ac-btn" onClick={share} disabled={!blob}>
              <Share2 size={12} style={{ display: 'inline', verticalAlign: '-2px', marginRight: 4 }} />
              SHARE
            </button>
            <button type="button" className="ac-btn is-ghost" onClick={onClose}>
              CLOSE
            </button>
          </div>
          {msg && <p className="ac-msg">{msg}</p>}
          <p className="ac-foot">
            The card uses the live price, 24 h change, 1 h and 7 d change, market cap, 24 h volume, 7-day sparkline and the top matching headline at the moment you opened this window. It is drawn in your browser and nothing is uploaded. Not financial advice.
          </p>
        </div>
      </div>
    </div>,
    document.body,
  )
}
