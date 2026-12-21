import { useRef } from 'react'
import { useCanvas } from './charts'

/**
 * Hero torus swarm (canvas, one rAF loop):
 *  - ~720 curved filaments on a 3D torus, rotated and projected every frame
 *  - 360 agent nodes on short outward spokes, pulsing; random amber/green flashes
 *  - a callout box (DOM text) that follows one tracked node
 *
 * SignalOverlay (separate canvas over the dashboard) draws red/orange bezier
 * curves from the torus to the Score Ladder whenever the feed updates scores.
 */

const clamp = (v, a, b) => Math.min(b, Math.max(a, v))
const TAU = Math.PI * 2

function buildTorus() {
  const R = 1
  const r = 0.42
  const filaments = []

  // poloidal arcs: wrap around the tube cross-section
  for (let i = 0; i < 360; i++) {
    const a0 = Math.random() * TAU
    const b0 = Math.random() * TAU
    const dir = Math.random() < 0.5 ? 1 : -1
    const span = 0.7 + Math.random() * 2
    const drift = (Math.random() - 0.5) * 0.3
    const steps = 5
    const pts = []
    for (let k = 0; k <= steps; k++) {
      const f = k / steps
      const b = b0 + f * span * dir
      const a = a0 + f * drift
      const rr = R + r * Math.cos(b)
      pts.push(rr * Math.cos(a), r * Math.sin(b), rr * Math.sin(a))
    }
    filaments.push({ pts, bucket: Math.floor(Math.random() * 4) })
  }

  // toroidal spirals: wrap around the major circle
  for (let i = 0; i < 360; i++) {
    const a0 = Math.random() * TAU
    const b0 = Math.random() * TAU
    const dir = Math.random() < 0.5 ? 1 : -1
    const span = 0.6 + Math.random() * 1.5
    const dB = (Math.random() - 0.5) * 1.9
    const steps = 6
    const pts = []
    for (let k = 0; k <= steps; k++) {
      const f = k / steps
      const a = a0 + f * span * dir
      const b = b0 + f * dB
      const rr = R + r * Math.cos(b)
      pts.push(rr * Math.cos(a), r * Math.sin(b), rr * Math.sin(a))
    }
    filaments.push({ pts, bucket: Math.floor(Math.random() * 4) })
  }

  // agent nodes on the tube surface, each with a short outward spoke
  const nodes = []
  for (let i = 0; i < 360; i++) {
    const a = Math.random() * TAU
    const b = Math.random() * TAU
    const cb = Math.cos(b)
    const sb = Math.sin(b)
    const rr = R + r * cb
    const nx = cb * Math.cos(a)
    const ny = sb
    const nz = cb * Math.sin(a)
    const len = 0.05 + Math.random() * 0.3
    nodes.push({
      x: rr * Math.cos(a),
      y: r * sb,
      z: rr * Math.sin(a),
      ex: rr * Math.cos(a) + nx * len,
      ey: r * sb + ny * len,
      ez: rr * Math.sin(a) + nz * len,
      phase: Math.random() * TAU,
      speed: 1.2 + Math.random() * 2.2,
      flash: 0,
      flashTone: 0,
    })
  }

  return { filaments, nodes }
}

export function TorusSwarm({ torus }) {
  const dataRef = useRef(null)
  const calloutRef = useRef(null)
  const trackRef = useRef(null)
  const labelPosRef = useRef({ x: -1, y: -1, t: -1 })

  const draw = (ctx, w, h, t, dt) => {
    if (!dataRef.current) dataRef.current = buildTorus()
    const data = dataRef.current

    const fov = 3.4
    const breathe = 1 + 0.024 * Math.sin(t * 1.7)
    const scale = Math.min(w / 2.95, h / 2.3) * breathe
    const cx = w * 0.5
    const cy = h * 0.49
    const spin = t * 0.16
    const ca = Math.cos(spin)
    const sa = Math.sin(spin)
    const tilt = 0.98 + Math.sin(t * 0.23) * 0.05
    const ct = Math.cos(tilt)
    const st = Math.sin(tilt)

    // spin + tilt + perspective projection, shared by filaments and nodes
    // (one reused output object, so no allocation per point)
    const out = { x: 0, y: 0 }
    const project = (x, y, z) => {
      const x1 = x * ca - z * sa
      const z1 = x * sa + z * ca
      const y2 = y * ct - z1 * st
      const z2 = y * st + z1 * ct
      const p = (fov / (fov + z2)) * scale
      out.x = cx + x1 * p
      out.y = cy - y2 * p
      return out
    }

    // soft blue glow behind the swarm
    ctx.save()
    const bg = ctx.createRadialGradient(cx, cy, scale * 0.2, cx, cy, scale * 2)
    bg.addColorStop(0, 'rgba(8,14,26,0)')
    bg.addColorStop(0.45, 'rgba(74,163,255,0.11)')
    bg.addColorStop(0.7, 'rgba(120,170,255,0.08)')
    bg.addColorStop(1, 'rgba(7,10,18,0)')
    ctx.fillStyle = bg
    ctx.fillRect(0, 0, w, h)
    ctx.restore()

    // filaments, batched into 4 tone/alpha paths
    const paths = [new Path2D(), new Path2D(), new Path2D(), new Path2D()]
    for (const f of data.filaments) {
      const path = paths[f.bucket]
      const pts = f.pts
      for (let i = 0; i < pts.length; i += 3) {
        const q = project(pts[i], pts[i + 1], pts[i + 2])
        if (i === 0) path.moveTo(q.x, q.y)
        else path.lineTo(q.x, q.y)
      }
    }

    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    // wide faint bloom for the bright filament paths only
    ctx.strokeStyle = 'rgba(110,160,255,0.15)'
    ctx.lineWidth = 3.0
    for (let b = 0; b < 2; b++) ctx.stroke(paths[b])
    // crisp thin pass
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    ctx.lineWidth = 0.85
    for (let b = 0; b < 4; b++) {
      const tone = b % 2
      const bright = b < 2
      ctx.strokeStyle =
        tone === 0
          ? `rgba(224,236,255,${bright ? 0.62 : 0.9})`
          : `rgba(122,172,255,${bright ? 0.55 : 0.82})`
      ctx.stroke(paths[b])
    }
    ctx.restore()

    // node flashes (rate + colour biased by the feed)
    const flashRate = 0.5 + clamp(torus.edge, 0, 5) * 0.1
    const greenBias = clamp(torus.pUp, 0.2, 0.8)
    for (const nd of data.nodes) {
      if (nd.flash > 0) nd.flash = Math.max(0, nd.flash - dt * 2.4)
      else if (Math.random() < flashRate * dt) {
        nd.flash = 1
        nd.flashTone = Math.random() < greenBias ? 1 : 0
      }
    }

    // tracked node for the callout (switches every few seconds)
    if (!trackRef.current || t >= trackRef.current.next) {
      const el = calloutRef.current
      const halfW = el ? el.offsetWidth / 2 : 170
      trackRef.current = { idx: Math.floor(Math.random() * data.nodes.length), next: t + 3.4, halfW }
    }
    const trackedNode = data.nodes[trackRef.current.idx]
    let tracked = null

    // nodes + spokes, batched into two paths (spokes, dots);
    // only flashing nodes are drawn one by one
    const spokePath = new Path2D()
    const dotPath = new Path2D()
    const flashing = []

    for (const nd of data.nodes) {
      const base = project(nd.x, nd.y, nd.z)
      const bx = base.x
      const by = base.y
      const tip = project(nd.ex, nd.ey, nd.ez)
      const ex = tip.x
      const ey = tip.y

      const pulse = 0.6 + 0.4 * Math.sin(t * nd.speed + nd.phase)

      spokePath.moveTo(bx, by)
      spokePath.lineTo(ex, ey)

      if (nd.flash > 0.05) {
        flashing.push({ bx, by, ex, ey, pulse, tone: nd.flashTone, flash: nd.flash })
      } else {
        const r = 0.9 + pulse * 0.6
        dotPath.moveTo(ex + r, ey)
        dotPath.arc(ex, ey, r, 0, TAU)
      }

      if (nd === trackedNode) tracked = { ex, ey }
    }

    ctx.save()
    ctx.globalCompositeOperation = 'lighter'
    ctx.strokeStyle = 'rgba(170,200,245,0.42)'
    ctx.lineWidth = 0.8
    ctx.stroke(spokePath)

    ctx.fillStyle = '#eef4ff'
    ctx.globalAlpha = 0.92
    ctx.fill(dotPath)
    ctx.globalAlpha = 1

    for (const f of flashing) {
      const tone = f.tone ? '#34e89e' : '#f5a524'
      const r = 1.2 + f.pulse * 0.7 + f.flash * 2.8
      ctx.strokeStyle = f.tone ? 'rgba(52,232,158,0.75)' : 'rgba(245,165,36,0.8)'
      ctx.lineWidth = 0.9
      ctx.beginPath()
      ctx.moveTo(f.bx, f.by)
      ctx.lineTo(f.ex, f.ey)
      ctx.stroke()
      ctx.fillStyle = f.tone ? 'rgba(52,232,158,0.22)' : 'rgba(245,165,36,0.24)'
      ctx.beginPath()
      ctx.arc(f.ex, f.ey, r * 4.4, 0, TAU)
      ctx.fill()
      ctx.fillStyle = tone
      ctx.beginPath()
      ctx.arc(f.ex, f.ey, r, 0, TAU)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(f.ex, f.ey, r * 0.42, 0, TAU)
      ctx.fill()
      // expanding ring while the flash fades
      const ring = (1 - f.flash) * 15
      ctx.strokeStyle = f.tone
        ? `rgba(52,232,158,${(0.7 * f.flash).toFixed(2)})`
        : `rgba(245,165,36,${(0.75 * f.flash).toFixed(2)})`
      ctx.lineWidth = 1
      ctx.beginPath()
      ctx.arc(f.ex, f.ey, ring + 2.5, 0, TAU)
      ctx.stroke()
    }
    ctx.restore()

    // callout follows the tracked node (DOM text, moved by style, no re-render)
    if (tracked && calloutRef.current) {
      const el = calloutRef.current
      const halfW = trackRef.current.halfW || 170
      const lx = clamp(tracked.ex, halfW + 4, Math.max(halfW + 4, w - halfW - 4))
      const ly = clamp(tracked.ey - 14, 40, Math.max(40, h - 12))

      const prev = labelPosRef.current
      if (t - prev.t > 0.06 && (Math.abs(lx - prev.x) > 0.6 || Math.abs(ly - prev.y) > 0.6)) {
        labelPosRef.current = { x: lx, y: ly, t }
        el.style.left = `${lx.toFixed(1)}px`
        el.style.top = `${ly.toFixed(1)}px`
      }

      // connector + ring around the tracked node
      ctx.save()
      ctx.strokeStyle = 'rgba(226,236,255,0.62)'
      ctx.lineWidth = 1.2
      ctx.setLineDash([2, 2])
      ctx.beginPath()
      ctx.moveTo(tracked.ex, tracked.ey)
      ctx.lineTo(lx, ly)
      ctx.stroke()
      ctx.setLineDash([])
      const ta = 0.5 + 0.5 * Math.sin(t * 4)
      ctx.strokeStyle = `rgba(255,255,255,${(0.4 + ta * 0.5).toFixed(2)})`
      ctx.lineWidth = 1.3
      ctx.beginPath()
      ctx.arc(tracked.ex, tracked.ey, 4.5 + ta * 2.2, 0, TAU)
      ctx.stroke()
      ctx.restore()
    }
  }

  const canvasRef = useCanvas(draw)

  return (
    <div className="ts-torus-stage ts-torus-stage--live">
      <canvas ref={canvasRef} className="ts-canvas" aria-hidden="true" />
      <div className="ts-torus-callout" ref={calloutRef}>
        <b>BTC-USD FLOW</b> · BUY SHARE {(torus.buyShare * 100).toFixed(0)}% · {torus.rate.toFixed(1)} TRADES/S{' '}
        <span className="ts-amber">[λ {torus.lambda.toFixed(1)}/S]</span> {torus.regime}
      </div>
    </div>
  )
}

/* ================================================================== */
/* Signal curves: torus swarm -> Score Ladder rows                     */
/* ================================================================== */

export function SignalOverlay({ scores }) {
  const stateRef = useRef(null)

  const draw = (ctx, w, h, t) => {
    if (!stateRef.current) stateRef.current = { signals: [], prevScores: null }
    const st = stateRef.current

    // a new score ladder from the feed spawns one or two signal curves
    if (scores !== st.prevScores) {
      const old = st.prevScores
      st.prevScores = scores
      if (old) {
        const canvas = canvasRef.current
        const torus = document.querySelector('.ts-torus-stage--live canvas')
        const rows = Array.from(document.querySelectorAll('.ts-score-row'))
        if (canvas && torus && rows.length) {
          const cr = canvas.getBoundingClientRect()
          const tr = torus.getBoundingClientRect()
          // the canvas draws in logical px; rects are in screen px when the page is auto-scaled
          const k = cr.width / Math.max(1, canvas.clientWidth || cr.width)

          // target the row with the biggest score change
          let bestIdx = Math.floor(Math.random() * rows.length)
          let bestDelta = 0
          for (let i = 0; i < Math.min(rows.length, scores.length); i++) {
            const before = old.find((r) => r.id === scores[i].id)
            if (!before) continue
            const d = scores[i].score - before.score
            if (Math.abs(d) > Math.abs(bestDelta)) {
              bestDelta = d
              bestIdx = i
            }
          }

          const spawn = (rowIdx, delay) => {
            const row = rows[rowIdx]
            if (!row) return
            const rr = row.getBoundingClientRect()
            const x1 = (rr.left - cr.left) / k - 6
            const y1 = (rr.top - cr.top) / k + rr.height / k / 2
            const x0 = (tr.left - cr.left) / k + (tr.width / k) * (0.62 + Math.random() * 0.16)
            const y0 = (tr.top - cr.top) / k + (tr.height / k) * (0.34 + Math.random() * 0.32)
            const dx = x1 - x0
            const scoreRow = scores[rowIdx]
            st.signals.push({
              born: t + delay,
              dur: 0.8 + Math.random() * 0.25,
              x0,
              y0,
              x1,
              y1,
              cp1x: x0 + dx * 0.42,
              cp1y: y0 - 30 - Math.random() * 55,
              cp2x: x1 - dx * 0.3,
              cp2y: y1 + 20 + Math.random() * 30,
              color: scoreRow?.color || '#ff8c42',
            })
          }

          spawn(bestIdx, 0)
          if (Math.random() < 0.45) spawn(Math.floor(Math.random() * rows.length), 0.12)
          if (st.signals.length > 14) st.signals.splice(0, st.signals.length - 14)
        }
      }
    }

    // drop finished signals
    st.signals = st.signals.filter((s) => t - s.born < s.dur + 0.38)

    ctx.save()
    ctx.lineCap = 'round'
    ctx.lineJoin = 'round'
    for (const s of st.signals) {
      const elapsed = t - s.born
      if (elapsed < 0) continue
      const p = clamp(elapsed / s.dur, 0, 1)
      const fade = elapsed > s.dur ? clamp(1 - (elapsed - s.dur) / 0.35, 0, 1) : 1

      const B = (u) => {
        const m = 1 - u
        const a = m * m * m
        const b = 3 * m * m * u
        const c = 3 * m * u * u
        const d = u * u * u
        return [a * s.x0 + b * s.cp1x + c * s.cp2x + d * s.x1, a * s.y0 + b * s.cp1y + c * s.cp2y + d * s.y1]
      }

      // faint guide curve
      ctx.save()
      ctx.beginPath()
      for (let i = 0; i <= 30; i++) {
        const [x, y] = B(i / 30)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.strokeStyle = 'rgba(255,255,255,0.075)'
      ctx.lineWidth = 1
      ctx.stroke()
      ctx.restore()

      // travelling comet (the dash that flies to the Score Ladder);
      // glow = wide low-alpha stroke, no shadowBlur (full-screen canvas)
      const tail = Math.max(0, p - 0.32)
      ctx.save()
      ctx.beginPath()
      const N = 14
      for (let i = 0; i <= N; i++) {
        const u = tail + (p - tail) * (i / N)
        const [x, y] = B(u)
        if (i === 0) ctx.moveTo(x, y)
        else ctx.lineTo(x, y)
      }
      ctx.lineJoin = 'round'
      ctx.strokeStyle = s.color
      ctx.globalAlpha = 0.2 * fade
      ctx.lineWidth = 5
      ctx.stroke()
      ctx.globalAlpha = 0.95 * fade
      ctx.lineWidth = 1.8
      ctx.stroke()
      ctx.restore()

      // bright head with a two-step soft halo
      const [hx, hy] = B(p)
      ctx.save()
      ctx.globalAlpha = 0.1 * fade
      ctx.fillStyle = s.color
      ctx.beginPath()
      ctx.arc(hx, hy, 14, 0, TAU)
      ctx.fill()
      ctx.globalAlpha = 0.22 * fade
      ctx.fillStyle = s.color
      ctx.beginPath()
      ctx.arc(hx, hy, 8, 0, TAU)
      ctx.fill()
      ctx.globalAlpha = fade
      ctx.fillStyle = s.color
      ctx.beginPath()
      ctx.arc(hx, hy, 4, 0, TAU)
      ctx.fill()
      ctx.fillStyle = '#ffffff'
      ctx.beginPath()
      ctx.arc(hx, hy, 2, 0, TAU)
      ctx.fill()
      ctx.restore()

      // impact ripples on the row (second ring a little later)
      if (elapsed >= s.dur) {
        const e = elapsed - s.dur
        ctx.save()
        ctx.strokeStyle = s.color
        for (const [lag, weight, reach] of [
          [0, 1.3, 18],
          [0.09, 0.9, 14],
        ]) {
          const k = (e - lag) / 0.35
          if (k <= 0 || k >= 1) continue
          ctx.globalAlpha = (1 - k) * 0.8
          ctx.lineWidth = weight
          ctx.beginPath()
          ctx.arc(s.x1, s.y1, 4 + k * reach, 0, TAU)
          ctx.stroke()
        }
        ctx.restore()
      }
    }
    ctx.restore()
  }

  const canvasRef = useCanvas(draw)

  return (
    <div className="ts-signal-layer" aria-hidden="true">
      <canvas ref={canvasRef} className="ts-canvas" />
    </div>
  )
}
