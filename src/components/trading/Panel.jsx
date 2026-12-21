import { useEffect, useState } from 'react'
import { createPortal } from 'react-dom'
import './trading.css'

/**
 * Reusable box for every panel of the Trading System dashboard.
 * title: bold label, subtitle: dim text after it, badge: small tag at the right.
 * help: one or more plain sentences shown behind the small "?" button.
 */
export function Panel({ title, subtitle, badge, badgeTone = 'green', right, className = '', bodyClassName = '', help, id, panelRef, children }) {
  const [helpOpen, setHelpOpen] = useState(false)

  useEffect(() => {
    if (!helpOpen) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') setHelpOpen(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [helpOpen])

  const lines = help ? (Array.isArray(help) ? help : [help]) : null

  return (
    <section id={id} ref={panelRef} className={`ts-panel ${className}`}>
      <header className="ts-panel-head">
        <span className="ts-panel-title">{title}</span>
        {subtitle && <span className="ts-panel-sub">{subtitle}</span>}
        {right}
        {badge && <span className={`ts-badge ts-badge--${badgeTone}`}>{badge}</span>}
        {lines && (
          <button
            type="button"
            className="ts-help-btn"
            onClick={() => setHelpOpen(true)}
            title={`How to read ${title}`}
            aria-label={`How to read ${title}`}
          >
            ?
          </button>
        )}
      </header>
      <div className={`ts-panel-body ${bodyClassName}`}>{children}</div>

      {lines &&
        helpOpen &&
        createPortal(
          <div
            className="ts-pop-modal"
            role="dialog"
            aria-modal="true"
            aria-label={`How to read ${title}`}
            onMouseDown={(e) => {
              if (e.target === e.currentTarget) setHelpOpen(false)
            }}
          >
            <div className="ts-pop-card ts-help-card">
              <header className="ts-pop-head">
                <span className="ts-panel-title">HOW TO READ · {title}</span>
                <button type="button" className="ts-pop-close" onClick={() => setHelpOpen(false)} title="Close (Esc)" aria-label="Close help">
                  ✕
                </button>
              </header>
              <div className="ts-pop-body">
                {lines.map((line, i) => (
                  <p key={i} className="ts-help-text">
                    {line}
                  </p>
                ))}
                <p className="ts-help-foot">Plain words for this panel. Every number comes from live public market feeds. Not financial advice.</p>
              </div>
            </div>
          </div>,
          document.body,
        )}
    </section>
  )
}
