import { useEffect, useRef } from 'react'
import { NEWS_RULES } from '../../lib/newsSignal'

/**
 * Popover with the top headlines behind a coin's news read. Opens when you
 * click a news read on the DESK Signal Ladder, the FUTURES bar or the BTC 1H
 * setup. Every row is a real story from the live RSS wire.
 */

const signed = (v) => `${v > 0 ? '+' : ''}${v}`

function ageText(ts, now) {
  const h = Math.max(0, (now - ts) / 3600000)
  if (h < 1) return `${Math.max(1, Math.round(h * 60))} MIN AGO`
  if (h < 48) return `${Math.round(h)} H AGO`
  return `${Math.round(h / 24)} D AGO`
}

const TAGS = {
  long: { text: 'BULL', cls: 'is-up' },
  short: { text: 'BEAR', cls: 'is-down' },
  neutral: { text: 'FLAT', cls: '' },
}

export function NewsDrivers({ coin, news, onClose }) {
  const closeRef = useRef(onClose)
  closeRef.current = onClose

  useEffect(() => {
    if (!coin) return undefined
    const onKey = (e) => {
      if (e.key === 'Escape') closeRef.current()
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [coin])

  if (!coin) return null
  const now = Date.now()
  const ok = !!news?.available
  const top = ok && Array.isArray(news.top) ? news.top : []
  const labelTone = !ok ? 'grey' : news.bias > 0 ? 'green' : news.bias < 0 ? 'red' : 'grey'
  const weightPct = ok
    ? Math.round(NEWS_RULES.blendWeight * Math.min(1, Math.abs(news.bias) / NEWS_RULES.fullWeightBias) * 100)
    : 0
  const days = Math.round(NEWS_RULES.windowHours / 24)

  return (
    <div
      className="ts-news-modal"
      role="dialog"
      aria-modal="true"
      aria-label={`Top headlines behind the ${coin} news read`}
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose()
      }}
    >
      <div className="ts-news-card">
        <header className="ts-news-head">
          <span className="ts-panel-title">NEWS DRIVERS · {coin}</span>
          <span className="ts-panel-sub">LIVE RSS · LAST {days} DAYS</span>
          <span className={`ts-badge ts-badge--${labelTone}`}>{ok ? `${news.label} ${signed(news.bias)}` : 'NO NEWS'}</span>
          <button type="button" className="ts-news-close" onClick={onClose} title="Close (Esc)" aria-label="Close news drivers">
            ✕
          </button>
        </header>
        <div className="ts-news-body">
          {ok && (
            <p className="ts-news-sum">
              {news.count} {news.count === 1 ? 'STORY' : 'STORIES'} IN {days} D · {news.bull} BULL / {news.bear} BEAR / {news.neutral} FLAT ·{' '}
              {news.recent} IN LAST 12 H{news.duplicates > 0 ? ` · ${news.duplicates} DUPLICATE${news.duplicates === 1 ? '' : 'S'} DROPPED` : ''} · NEWS
              WEIGHT {weightPct}% OF THE SIGNAL SCORE
            </p>
          )}
          {top.length > 0 ? (
            <ul className="ts-news-list">
              {top.map((s) => {
                const tag = TAGS[s.sentiment] || TAGS.neutral
                const meta = [
                  s.source,
                  ageText(s.publishedAt, now),
                  s.coverage > 1 ? `${s.coverage} OUTLETS` : null,
                  s.impact ? 'HIGH IMPACT' : null,
                  `WEIGHT ${s.share}%`,
                ].filter(Boolean)
                return (
                  <li key={s.id}>
                    <a className="ts-news-item" href={s.link} target="_blank" rel="noopener noreferrer" title="Open this story in a new tab">
                      <span className={`ts-news-tag ${tag.cls}`}>{tag.text}</span>
                      <span className="ts-news-title">{s.title}</span>
                      <span className="ts-news-meta">{meta.join(' · ')}</span>
                    </a>
                  </li>
                )
              })}
            </ul>
          ) : (
            <p className="ts-news-empty">NO MATCHING HEADLINES IN THE LAST {days} DAYS.</p>
          )}
          <p className="ts-news-foot">
            Strongest stories in the {coin} read, sorted by effect on it. Weight = age (36 h half-life) × outlet coverage × high-impact words. Click a
            headline to open the story. This shows the news layer only, not the momentum score. Not financial advice.
          </p>
        </div>
      </div>
    </div>
  )
}
