import './trading.css'

/**
 * Reusable box for every panel of the Trading System dashboard.
 * title: bold label, subtitle: dim text after it, badge: small tag at the right.
 */
export function Panel({ title, subtitle, badge, badgeTone = 'green', right, className = '', bodyClassName = '', children }) {
  return (
    <section className={`ts-panel ${className}`}>
      <header className="ts-panel-head">
        <span className="ts-panel-title">{title}</span>
        {subtitle && <span className="ts-panel-sub">{subtitle}</span>}
        {right}
        {badge && <span className={`ts-badge ts-badge--${badgeTone}`}>{badge}</span>}
      </header>
      <div className={`ts-panel-body ${bodyClassName}`}>{children}</div>
    </section>
  )
}
