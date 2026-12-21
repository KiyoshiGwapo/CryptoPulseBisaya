import { useEffect } from 'react'
import { createPortal } from 'react-dom'
import { SIGHIST_RULES } from '../../lib/signalHistory'

/**
 * Signal hit rate window for the DESK Signal Ladder. Shows how often a signal
 * sample (score >= 65 UP call, score <= 35 DOWN call) was followed by a move
 * the called way 5 and 15 minutes later. Built from this browser's samples.
 */

const pct = (h, n) => (n > 0 ? `${Math.round((h / n) * 100)}%` : '—')

function mins(ms) {
  if (!ms) return '—'
  const m = Math.max(0, Math.round((Date.now() - ms) / 60000))
  if (m < 1) return '<1 MIN'
  if (m < 60) return `${m} MIN`
  return `${(m / 60).toFixed(1)} H`
}

function hitTone(hits, n) {
  if (!n) return 'ts-mute'
  return hits / n >= 0.5 ? 'ts-green' : 'ts-red'
}

export function SignalHistory({ open, onClose, evalResult, onClear }) {
  useEffect(() => {
    if (!open) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') onClose()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [open, onClose])

  if (!open) return null
  const { rows, overall, since, snapshots } = evalResult
  const h5 = overall.hits['5m']
  const n5 = overall.n['5m']
  const h15 = overall.hits['15m']
  const n15 = overall.n['15m']

  return createPortal(
    <div
      className="ts-pop-modal"
      role="dialog"
      aria-modal="true"
      aria-label="Signal hit rate"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="ts-pop-card ts-hist-card">
        <header className="ts-pop-head">
          <span className="ts-panel-title">SIGNAL HIT RATE</span>
          <span className="ts-panel-sub">
            SCORE ≥ {SIGHIST_RULES.upScore} = UP CALL · SCORE ≤ {SIGHIST_RULES.downScore} = DOWN CALL
          </span>
          <span className="ts-badge ts-badge--cyan">{snapshots} SAMPLES</span>
          <button type="button" className="ts-pop-close" onClick={onClose} title="Close (Esc)" aria-label="Close signal hit rate">
            ✕
          </button>
        </header>
        <div className="ts-pop-body">
          <div className="ts-hist-sum">
            <div>
              <span className="ts-kv-label">5 MIN HIT RATE</span>
              <span className={`ts-hist-big ${n5 ? hitTone(h5, n5) : ''}`}>{pct(h5, n5)}</span>
              <span className="ts-hist-note">
                {h5} / {n5} SAMPLES
              </span>
            </div>
            <div>
              <span className="ts-kv-label">15 MIN HIT RATE</span>
              <span className={`ts-hist-big ${n15 ? hitTone(h15, n15) : ''}`}>{pct(h15, n15)}</span>
              <span className="ts-hist-note">
                {h15} / {n15} SAMPLES
              </span>
            </div>
            <div>
              <span className="ts-kv-label">HISTORY WINDOW</span>
              <span className="ts-hist-big">{mins(since)}</span>
              <span className="ts-hist-note">THIS BROWSER · UPDATES EVERY 15 S</span>
            </div>
          </div>

          {rows.length > 0 ? (
            <div className="ts-hist-table">
              <div className="ts-hist-row ts-hist-row--head">
                <span>SIGNAL</span>
                <span>SAMPLES</span>
                <span>5 MIN HIT</span>
                <span>15 MIN HIT</span>
                <span>AVG 5 MIN MOVE</span>
              </div>
              {rows.map((r) => (
                <div key={r.id} className="ts-hist-row">
                  <span className="ts-hist-name">{r.id.replace('-', ' ')}</span>
                  <span>{r.samples}</span>
                  <span className={hitTone(r.hits['5m'], r.n['5m'])}>
                    {pct(r.hits['5m'], r.n['5m'])} <em>({r.hits['5m']}/{r.n['5m']})</em>
                  </span>
                  <span className={hitTone(r.hits['15m'], r.n['15m'])}>
                    {pct(r.hits['15m'], r.n['15m'])} <em>({r.hits['15m']}/{r.n['15m']})</em>
                  </span>
                  <span className={r.moves['5m'] == null ? 'ts-mute' : r.moves['5m'] >= 0 ? 'ts-green' : 'ts-red'}>
                    {r.moves['5m'] == null ? '—' : `${r.moves['5m'] >= 0 ? '+' : ''}${r.moves['5m'].toFixed(1)} BPS`}
                  </span>
                </div>
              ))}
            </div>
          ) : (
            <p className="ts-hist-empty">
              NO SAMPLES YET. THE DESK SAVES ONE SAMPLE EVERY 15 SECONDS WHILE THIS PAGE IS OPEN. CALLS NEED A SCORE OF {SIGHIST_RULES.upScore} OR MORE (UP) OR {SIGHIST_RULES.downScore} OR LESS (DOWN). CHECK BACK AFTER 5 TO 15 MINUTES.
            </p>
          )}

          <p className="ts-news-foot">
            Hit = price moved the called way (UP for a high score, DOWN for a low score) 5 or 15 minutes after the sample. AVG MOVE is the average 5-minute move in the called direction, in basis points (0.01%). Samples overlap in time, so they are not independent trades. History stays in this browser and clears after {Math.round((SIGHIST_RULES.keepMs / 3600000) * 10) / 10} hours. Not financial advice.
          </p>

          {onClear && rows.length > 0 && (
            <button type="button" className="ts-mini-btn ts-hist-clear" onClick={onClear}>
              CLEAR HISTORY
            </button>
          )}
        </div>
      </div>
    </div>,
    document.body,
  )
}
