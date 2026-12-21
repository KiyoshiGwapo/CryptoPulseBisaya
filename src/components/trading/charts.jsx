import { useEffect, useRef } from 'react'

/**
 * Canvas charts for the Trading System dashboard.
 * Each chart owns one requestAnimationFrame loop, is devicePixelRatio-aware
 * and reads the simulated feed through props (no React re-render per frame).
 */

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const lerp = (a, b, k) => a + (b - a) * k

const COL = {
  green: '#34e89e',
  red: '#ff3b5c',
  amber: '#f5a524',
  cyan: '#4aa3ff',
  teal: '#5eead4',
  white: '#e8eef7',
  grid: 'rgba(255,255,255,0.08)',
}

/* ---------- shared canvas hook ---------- */

export function useCanvas(draw, { maxDpr = 2 } = {}) {
  const canvasRef = useRef(null)
  const drawRef = useRef(draw)
  drawRef.current = draw

  useEffect(() => {
    const canvas = canvasRef.current
    if (!canvas) return undefined
    const ctx = canvas.getContext('2d')
    if (!ctx) return undefined

    let raf = 0
    let w = 0
    let h = 0
    let dpr = 1
    let k = 1 // CSS scale of the frame (1 when no auto-fit zoom is applied)
    let ready = false

    const resize = () => {
      const rect = canvas.getBoundingClientRect()
      if (rect.width < 2 || rect.height < 2) return
      dpr = Math.min(window.devicePixelRatio || 1, maxDpr)
      // Draw in logical (CSS) pixels so lines and labels scale with the page,
      // but keep the backing store at full screen resolution so they stay sharp.
      w = canvas.clientWidth || rect.width
      h = canvas.clientHeight || rect.height
      k = rect.width / w
      const pw = Math.round(w * k * dpr)
      const ph = Math.round(h * k * dpr)
      if (canvas.width !== pw || canvas.height !== ph) {
        canvas.width = pw
        canvas.height = ph
      }
      ready = true
    }

    resize()
    const ro = new ResizeObserver(resize)
    ro.observe(canvas)

    let last = performance.now()
    const loop = (now) => {
      const dt = Math.min(0.05, Math.max(0.001, (now - last) / 1000))
      last = now
      if (ready) {
        ctx.setTransform(dpr * k, 0, 0, dpr * k, 0, 0)
        ctx.clearRect(0, 0, w, h)
        ctx.save()
        drawRef.current(ctx, w, h, now / 1000, dt)
        ctx.restore()
      }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)

    return () => {
      cancelAnimationFrame(raf)
      ro.disconnect()
    }
  }, [maxDpr])

  return canvasRef
}

/* ---------- small drawing helpers ---------- */

function roundRect(ctx, x, y, w, h, r) {
  if (typeof ctx.roundRect === 'function') {
    ctx.beginPath()
    ctx.roundRect(x, y, w, h, r)
    return
  }
  ctx.beginPath()
  ctx.moveTo(x + r, y)
  ctx.arcTo(x + w, y, x + w, y + h, r)
  ctx.arcTo(x + w, y + h, x, y + h, r)
  ctx.arcTo(x, y + h, x, y, r)
  ctx.arcTo(x, y, x + w, y, r)
  ctx.closePath()
}

function drawTag(ctx, w, h, y, text, bg, fg) {
  ctx.save()
  ctx.font = '700 10px "JetBrains Mono", ui-monospace, monospace'
  const tw = ctx.measureText(text).width
  const bw = tw + 12
  const bh = 16
  const x = Math.max(0, w - bw - 1)
  const yy = clamp(y - bh / 2, 1, Math.max(1, h - bh - 1))
  ctx.shadowColor = bg
  ctx.shadowBlur = 12
  ctx.fillStyle = bg
  roundRect(ctx, x, yy, bw, bh, 2)
  ctx.fill()
  ctx.shadowBlur = 0
  ctx.fillStyle = fg
  ctx.textBaseline = 'middle'
  ctx.fillText(text, x + 6, yy + bh / 2 + 0.6)
  ctx.restore()
}

function strokeSeries(ctx, pts, color, width, blur) {
  if (!pts.length) return
  ctx.save()
  ctx.beginPath()
  for (let i = 0; i < pts.length; i++) {
    if (i === 0) ctx.moveTo(pts[i][0], pts[i][1])
    else ctx.lineTo(pts[i][0], pts[i][1])
  }
  ctx.strokeStyle = color
  ctx.lineWidth = width
  ctx.lineJoin = 'round'
  ctx.lineCap = 'round'
  ctx.shadowColor = color
  ctx.shadowBlur = blur
  ctx.stroke()
  ctx.restore()
}

const minOf = (arr, get = (v) => v) => arr.reduce((m, v) => Math.min(m, get(v)), Infinity)
const maxOf = (arr, get = (v) => v) => arr.reduce((m, v) => Math.max(m, get(v)), -Infinity)

/** Ease st.lo / st.hi toward the padded value range (shared by quant and tape). */
function smoothRange(st, lo, hi, dt, padLo, padHi) {
  const span = Math.max(1, hi - lo)
  const targetLo = lo - span * padLo
  const targetHi = hi + span * padHi
  if (st.lo == null) {
    st.lo = targetLo
    st.hi = targetHi
  } else {
    const k = Math.min(1, dt * 3.5)
    st.lo = lerp(st.lo, targetLo, k)
    st.hi = lerp(st.hi, targetHi, k)
  }
}

/* ================================================================== */
/* 1 · Edge oscillator — three scrolling lines + event dots            */
/* ================================================================== */

const EDGE_MAX = 110

/**
 * edge.raw   microprice − mid (bps, amber)
 * edge.book  Kalman trend: mid − filtered fair (bps, white)
 * edge.crowd trade-flow imbalance last 10 s (−1..1, red/green band at the bottom)
 * History starts empty and fills with real ticks.
 */
export function EdgeOscillatorChart({ edge }) {
  const stateRef = useRef(null)

  const draw = (ctx, w, h, t, dt) => {
    const key = `${edge.raw}|${edge.book}|${edge.crowd}`
    if (!stateRef.current) {
      stateRef.current = { hist: [{ raw: edge.raw, book: edge.book, crowd: edge.crowd }], key, lastPush: t, scale: null }
    }
    const st = stateRef.current
    if (key !== st.key) {
      st.key = key
      st.hist.push({ raw: edge.raw, book: edge.book, crowd: edge.crowd })
      if (st.hist.length > EDGE_MAX) st.hist.shift()
      st.lastPush = t
    }

    const n = st.hist.length
    const step = w / (EDGE_MAX - 1)
    const shift = clamp((t - st.lastPush) / 0.5, 0, 1) * step
    const padY = 5
    // symmetric scale around zero, eased so the lines do not jump
    const target = Math.max(0.02, maxOf(st.hist, (p) => Math.max(Math.abs(p.raw), Math.abs(p.book))) * 1.15)
    st.scale = st.scale == null ? target : lerp(st.scale, target, Math.min(1, dt * 3))
    const topH = (h - padY * 2) * 0.72
    const yRaw = (v) => padY + topH / 2 - (clamp(v, -st.scale, st.scale) / st.scale) * (topH / 2)
    const bandTop = padY + topH + 4
    const bandH = Math.max(6, h - padY - bandTop)
    const yCrowd = (v) => bandTop + bandH / 2 - clamp(v, -1, 1) * (bandH / 2)
    const X = (i) => w - (n - 1 - i) * step - shift

    // zero lines
    ctx.save()
    ctx.strokeStyle = 'rgba(52,232,158,0.55)'
    ctx.setLineDash([3, 3])
    ctx.lineWidth = 1.2
    for (const y of [yRaw(0), yCrowd(0)]) {
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }
    ctx.restore()

    if (n < 2) return
    // lines: Kalman trend (white), microprice edge (amber), flow imbalance (red)
    strokeSeries(ctx, st.hist.map((p, i) => [X(i), yRaw(p.book)]), COL.white, 1.5, 6)
    strokeSeries(ctx, st.hist.map((p, i) => [X(i), yRaw(p.raw)]), COL.amber, 2.1, 12)
    strokeSeries(ctx, st.hist.map((p, i) => [X(i), yCrowd(p.crowd)]), COL.red, 1.5, 8)

    // dots where the flow is strongly one-sided
    ctx.save()
    for (let i = n - 1; i >= 0; i -= 6) {
      const p = st.hist[i]
      if (Math.abs(p.crowd) < 0.5) continue
      const color = p.crowd > 0 ? COL.green : COL.red
      ctx.beginPath()
      ctx.arc(X(i), yCrowd(p.crowd), 2.3, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.shadowColor = color
      ctx.shadowBlur = 8
      ctx.fill()
    }
    ctx.restore()

    // newest point pulse
    const lastX = X(n - 1)
    const lastY = yRaw(st.hist[n - 1].raw)
    const pulse = 3.5 + ((Math.sin(t * 5) + 1) / 2) * 3.5
    ctx.save()
    ctx.strokeStyle = 'rgba(245,165,36,0.7)'
    ctx.lineWidth = 1.4
    ctx.beginPath()
    ctx.arc(lastX, lastY, pulse + 2, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#fff6dd'
    ctx.shadowColor = COL.amber
    ctx.shadowBlur = 14
    ctx.beginPath()
    ctx.arc(lastX, lastY, 2.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  const canvasRef = useCanvas(draw)
  return <canvas ref={canvasRef} className="ts-canvas" aria-hidden="true" />
}

/* ================================================================== */
/* 2 · Monte Carlo fan — progressive draw, resets every ~5 s           */
/* ================================================================== */

const FAN_CYCLE = 4.8

/**
 * Monte Carlo fan for the next 60 s: 64 paths with the live per-tick GARCH
 * volatility (exit.sigmaTickBps). Barrier lines at ±exit.barrier bps.
 * Values are in bps from the current price.
 */
function makeFanCycle(t, exit) {
  const count = 64
  const steps = 46
  const stepSd = Math.max(1e-6, exit.sigmaTickBps) * Math.sqrt(120 / (steps - 1))
  const paths = []
  for (let i = 0; i < count; i++) {
    let v = 0
    const pts = [v]
    for (let s = 1; s < steps; s++) {
      // Box-Muller normal draw
      const u = 1 - Math.random()
      const z = Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * Math.random())
      v += z * stepSd
      pts.push(v)
    }
    paths.push({ pts, color: pts[steps - 1] >= 0 ? COL.green : COL.red })
  }
  const range = Math.max(exit.barrier * 1.35, 3 * stepSd * Math.sqrt(steps - 1), 1)
  return { start: t, paths, steps, range, barrier: exit.barrier }
}

export function MonteCarloFanChart({ exit }) {
  const stateRef = useRef(null)

  const draw = (ctx, w, h, t) => {
    let st = stateRef.current
    if (!st || t - st.start >= FAN_CYCLE + 0.25) {
      st = makeFanCycle(t, exit)
      stateRef.current = st
    }
    const progress = clamp((t - st.start) / FAN_CYCLE, 0, 1)
    const fade = clamp((t - st.start) * 5, 0, 1)
    const padX = 10
    const padY = 4
    const cw = w - padX * 2
    const ch = h - padY * 2
    const X = (u) => padX + u * cw
    const Y = (v) => h - padY - clamp(0.5 + v / (2 * st.range), 0.02, 0.98) * ch
    const steps = st.steps
    const shown = Math.max(1, Math.floor(progress * (steps - 1)) + 1)

    // barrier lines
    ctx.save()
    ctx.setLineDash([5, 4])
    ctx.lineWidth = 1.4
    for (const [v, color] of [
      [st.barrier, COL.green],
      [0, COL.amber],
      [-st.barrier, COL.red],
    ]) {
      ctx.strokeStyle = color
      ctx.globalAlpha = 0.85
      const y = Y(v)
      ctx.beginPath()
      ctx.moveTo(padX, y)
      ctx.lineTo(w - padX, y)
      ctx.stroke()
    }
    ctx.restore()

    // paths: soft wide glow pass + thin pass
    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const path of st.paths) {
      ctx.beginPath()
      for (let i = 0; i < shown; i++) {
        const x = X(0.02 + 0.96 * (i / (steps - 1)))
        const y = Y(path.pts[i])
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.strokeStyle = path.color
      ctx.globalAlpha = 0.2 * fade
      ctx.lineWidth = 3.6
      ctx.stroke()
      ctx.globalAlpha = 0.74 * fade
      ctx.lineWidth = 1.15
      ctx.stroke()
    }

    // head dots on every 5th path
    const headIdx = shown - 1
    for (let i = 0; i < st.paths.length; i += 5) {
      const path = st.paths[i]
      ctx.globalAlpha = 0.95 * fade
      ctx.fillStyle = path.color
      ctx.beginPath()
      ctx.arc(X(0.02 + 0.96 * (headIdx / (steps - 1))), Y(path.pts[headIdx]), 2, 0, Math.PI * 2)
      ctx.fill()
    }

    // start anchor pulse
    const sx = X(0.02)
    const sy = Y(0)
    const pulse = 2.5 + ((Math.sin(t * 4) + 1) / 2) * 2.6
    ctx.globalAlpha = fade
    ctx.strokeStyle = 'rgba(255,255,255,0.5)'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.arc(sx, sy, pulse + 2, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#ffffff'
    ctx.shadowColor = COL.green
    ctx.shadowBlur = 14
    ctx.beginPath()
    ctx.arc(sx, sy, 2.7, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()
  }

  const canvasRef = useCanvas(draw)
  return <canvas ref={canvasRef} className="ts-canvas" aria-hidden="true" />
}

/* ================================================================== */
/* 3 · Quant metrics — candles + EMA lines + bell-curve overlay + tag  */
/* ================================================================== */

const QUANT_MAX_CANDLES = 46

/** quant.candles: real 1-minute BTC candles (oldest first), the last one live. */
export function QuantMetricsChart({ quant }) {
  const stateRef = useRef(null)

  const draw = (ctx, w, h, t, dt) => {
    if (!stateRef.current) stateRef.current = { candles: [], lo: null, hi: null }
    const st = stateRef.current
    st.candles = quant.candles || []
    if (!st.candles.length) return

    const candles = st.candles
    const n = candles.length

    // y range (smoothed); span is still needed for the bell overlay
    const lo = minOf(candles, (c) => c.l)
    const hi = maxOf(candles, (c) => c.h)
    const span = Math.max(1, hi - lo)
    smoothRange(st, lo, hi, dt, 0.25, 0.35)

    const padL = 2
    const padR = 58
    const padT = 4
    const padB = 4
    const chartW = Math.max(10, w - padR - padL)
    const Y = (v) => padT + (1 - (v - st.lo) / Math.max(1e-6, st.hi - st.lo)) * (h - padT - padB)
    const step = chartW / (QUANT_MAX_CANDLES - 1)
    const X = (i) => padL + chartW - (n - 1 - i) * step

    // bell-curve histogram overlay (strike distribution)
    const lastClose = candles[n - 1].c
    const sigma = Math.max(1, (hi - lo) / 3.2)
    ctx.save()
    const bars = 40
    const bw = chartW / bars
    ctx.fillStyle = 'rgba(74,163,255,0.17)'
    for (let b = 0; b < bars; b++) {
      const priceAt = st.lo + ((b + 0.5) / bars) * (st.hi - st.lo)
      const z = (priceAt - lastClose) / sigma
      const bh = Math.exp(-0.5 * z * z) * h * 0.42
      if (bh > 1) ctx.fillRect(padL + b * bw, h - padB - bh, Math.max(1, bw - 1), bh)
    }
    ctx.restore()

    // candles
    ctx.save()
    const bodyW = Math.max(2, Math.min(8, step * 0.6))
    for (let i = 0; i < n; i++) {
      const c = candles[i]
      const x = X(i)
      const yH = Y(c.h)
      const yL = Y(c.l)
      const yO = Y(c.o)
      const yC = Y(c.c)
      const up = c.c >= c.o
      const color = up ? COL.green : COL.red
      ctx.strokeStyle = color
      ctx.globalAlpha = 0.9
      ctx.lineWidth = 1.2
      ctx.beginPath()
      ctx.moveTo(x, yH)
      ctx.lineTo(x, yL)
      ctx.stroke()
      ctx.globalAlpha = 1
      ctx.fillStyle = color
      ctx.fillRect(x - bodyW / 2, Math.min(yO, yC), bodyW, Math.max(1.6, Math.abs(yC - yO)))
    }
    ctx.restore()

    // EMA lines (amber fast, teal slow)
    const closes = candles.map((c) => c.c)
    const ema = (period) => {
      const k = 2 / (period + 1)
      const out = []
      let e = closes[0]
      for (let i = 0; i < closes.length; i++) {
        e = closes[i] * k + e * (1 - k)
        out.push(e)
      }
      return out
    }
    strokeSeries(ctx, ema(8).map((v, i) => [X(i), Y(v)]), COL.amber, 1.8, 8)
    strokeSeries(ctx, ema(21).map((v, i) => [X(i), Y(v)]), COL.teal, 1.5, 7)

    // last price dashed line + tag
    const ly = Y(lastClose)
    ctx.save()
    ctx.strokeStyle = 'rgba(255,59,92,0.75)'
    ctx.setLineDash([3, 3])
    ctx.lineWidth = 1.2
    ctx.beginPath()
    ctx.moveTo(padL, ly)
    ctx.lineTo(padL + chartW, ly)
    ctx.stroke()
    ctx.restore()

    const lx = X(n - 1)
    const pulse = 2.5 + ((Math.sin(t * 5) + 1) / 2) * 2.8
    ctx.save()
    ctx.strokeStyle = 'rgba(255,59,92,0.75)'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.arc(lx, ly, pulse + 2, 0, Math.PI * 2)
    ctx.stroke()
    ctx.fillStyle = '#ffe1e6'
    ctx.shadowColor = COL.red
    ctx.shadowBlur = 14
    ctx.beginPath()
    ctx.arc(lx, ly, 2.6, 0, Math.PI * 2)
    ctx.fill()
    ctx.restore()

    drawTag(ctx, w, h, ly, Math.round(lastClose).toLocaleString('en-US'), COL.red, '#ffffff')
  }

  const canvasRef = useCanvas(draw)
  return <canvas ref={canvasRef} className="ts-canvas" aria-hidden="true" />
}

/* ================================================================== */
/* 4 · Trade tape — glowing line, trade dots, green price tag          */
/* ================================================================== */

const TAPE_MAX = 60

function seedTape(tape) {
  const hist = [...tape.rows].reverse().map((r) => ({ px: r.px, side: r.side }))
  return { hist, lastId: tape.rows[0]?.id, lastPush: -1, lo: null, hi: null }
}

export function TradeTapeChart({ tape }) {
  const stateRef = useRef(null)

  const draw = (ctx, w, h, t, dt) => {
    if (!stateRef.current) stateRef.current = seedTape(tape)
    const st = stateRef.current
    const head = tape.rows[0]
    if (head && head.id !== st.lastId) {
      st.lastId = head.id
      st.hist.push({ px: head.px, side: head.side })
      if (st.hist.length > TAPE_MAX) st.hist.shift()
      st.lastPush = t
    }
    const n = st.hist.length
    if (n < 1) return

    smoothRange(st, minOf(st.hist, (p) => p.px), maxOf(st.hist, (p) => p.px), dt, 0.3, 0.3)

    const padL = 4
    const padR = 52
    const padT = 8
    const padB = 8
    const chartW = Math.max(10, w - padR - padL)
    const Y = (v) => padT + (1 - (v - st.lo) / Math.max(1e-6, st.hi - st.lo)) * (h - padT - padB)
    const step = chartW / (TAPE_MAX - 1)
    const shift = clamp((t - st.lastPush) / 0.55, 0, 1) * step
    const X = (i) => padL + chartW - (n - 1 - i) * step - shift

    // area fill under the line
    ctx.save()
    ctx.beginPath()
    for (let i = 0; i < n; i++) {
      if (i === 0) ctx.moveTo(X(i), Y(st.hist[i].px))
      else ctx.lineTo(X(i), Y(st.hist[i].px))
    }
    ctx.lineTo(X(n - 1), h - padB)
    ctx.lineTo(X(0), h - padB)
    ctx.closePath()
    const grad = ctx.createLinearGradient(0, padT, 0, h)
    grad.addColorStop(0, 'rgba(52,232,158,0.32)')
    grad.addColorStop(1, 'rgba(52,232,158,0)')
    ctx.fillStyle = grad
    ctx.fill()
    ctx.restore()

    // glowing line
    strokeSeries(ctx, st.hist.map((p, i) => [X(i), Y(p.px)]), COL.green, 2.2, 14)

    // trade dots
    ctx.save()
    for (let i = Math.max(0, n - 44); i < n; i++) {
      const p = st.hist[i]
      const color = p.side === 'BUY' ? COL.green : COL.red
      ctx.beginPath()
      ctx.arc(X(i), Y(p.px), i === n - 1 ? 3 : 2, 0, Math.PI * 2)
      ctx.fillStyle = color
      ctx.shadowColor = color
      ctx.shadowBlur = i === n - 1 ? 12 : 6
      ctx.fill()
    }
    ctx.restore()

    // newest pulse + green price tag
    const lx = X(n - 1)
    const ly = Y(st.hist[n - 1].px)
    const pulse = 2.5 + ((Math.sin(t * 5) + 1) / 2) * 3
    ctx.save()
    ctx.strokeStyle = 'rgba(52,232,158,0.75)'
    ctx.lineWidth = 1.3
    ctx.beginPath()
    ctx.arc(lx, ly, pulse + 2, 0, Math.PI * 2)
    ctx.stroke()
    ctx.restore()

    drawTag(ctx, w, h, ly, Math.round(tape.tag).toLocaleString('en-US'), COL.green, '#05140e')
  }

  const canvasRef = useCanvas(draw)
  return <canvas ref={canvasRef} className="ts-canvas" aria-hidden="true" />
}

/* ================================================================== */
/* 5 · Match river — stacked bars that ease to the new tick            */
/* ================================================================== */

export function MatchRiverChart({ river }) {
  const stateRef = useRef(null)

  const draw = (ctx, w, h, t, dt) => {
    const targets = river.bars
    let st = stateRef.current
    if (!st) {
      st = { cur: targets.map((b) => ({ ...b })) }
      stateRef.current = st
    }
    while (st.cur.length < targets.length) st.cur.push({ ...targets[st.cur.length] })
    st.cur.length = targets.length

    const k = Math.min(1, dt * 8)
    for (let i = 0; i < st.cur.length; i++) {
      const c = st.cur[i]
      const tg = targets[i]
      c.h = lerp(c.h, tg.h, k)
      c.tip = lerp(c.tip, tg.tip, k)
      c.amber = lerp(c.amber, tg.amber, k)
      c.mid = lerp(c.mid, tg.mid, k)
    }

    const n = st.cur.length
    const padX = 2
    const padB = 2
    const topPad = 4
    const maxH = h - padB - topPad
    const slot = (w - padX * 2) / n
    const barW = Math.max(2, slot * 0.66)

    // faint level lines + baseline
    ctx.save()
    ctx.strokeStyle = COL.grid
    ctx.lineWidth = 1
    for (let g = 1; g <= 3; g++) {
      const y = Math.round(h - padB - (maxH * g) / 4) + 0.5
      ctx.beginPath()
      ctx.moveTo(0, y)
      ctx.lineTo(w, y)
      ctx.stroke()
    }
    ctx.strokeStyle = 'rgba(74,163,255,0.35)'
    ctx.beginPath()
    ctx.moveTo(0, h - padB + 0.5)
    ctx.lineTo(w, h - padB + 0.5)
    ctx.stroke()
    ctx.restore()

    const baseY = h - padB
    for (let i = 0; i < n; i++) {
      const b = st.cur[i]
      const x = padX + i * slot + (slot - barW) / 2
      const barH = (clamp(b.h, 0, 100) / 100) * maxH
      const tipH = (clamp(b.tip, 0, 100) / 100) * barH
      const amberH = (clamp(b.amber, 0, 100) / 100) * barH
      const midH = (clamp(b.mid, 0, 100) / 100) * barH
      const restH = Math.max(0, barH - tipH - amberH - midH)

      ctx.save()
      const grad = ctx.createLinearGradient(0, baseY, 0, baseY - barH)
      grad.addColorStop(0, '#0f2542')
      grad.addColorStop(1, '#2a5f9e')
      ctx.fillStyle = grad
      let y = baseY
      ctx.fillRect(x, y - restH, barW, restH)
      y -= restH
      ctx.fillStyle = '#4aa3ff'
      ctx.fillRect(x, y - midH, barW, midH)
      y -= midH
      ctx.fillStyle = '#f5a524'
      ctx.fillRect(x, y - amberH, barW, amberH)
      y -= amberH
      ctx.shadowColor = 'rgba(232,241,255,0.8)'
      ctx.shadowBlur = 8
      ctx.fillStyle = '#e8f1ff'
      ctx.fillRect(x, y - tipH, barW, tipH)
      ctx.restore()
    }

    // highlight ring around the newest bar
    if (n > 0) {
      const b = st.cur[n - 1]
      const x = padX + (n - 1) * slot + (slot - barW) / 2
      const barH = (clamp(b.h, 0, 100) / 100) * maxH
      const a = 0.25 + ((Math.sin(t * 3) + 1) / 2) * 0.3
      ctx.save()
      ctx.strokeStyle = `rgba(245,165,36,${a.toFixed(3)})`
      ctx.lineWidth = 1.3
      ctx.strokeRect(x - 0.5, baseY - barH - 0.5, barW + 1, barH + 1)
      ctx.restore()
    }
  }

  const canvasRef = useCanvas(draw)
  return <canvas ref={canvasRef} className="ts-canvas" aria-hidden="true" />
}
