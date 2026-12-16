import { CalendarClock } from 'lucide-react'
import { LiveChip, useNow } from './PageHead'
import { Link } from './Link'
import { fmtPhtDateTime } from '../lib/format'

/** High-impact macro events for the rest of this week (PHT). */
export function HighImpactWeek({ market }) {
  useNow(60000)
  const now = Date.now()
  const events = (market.calendar || []).filter((e) => e.impact === 'High' && e.date > now - 3600000).slice(0, 8)
  return (
    <section className="panel p-5 sm:p-6">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="label">High-impact this week</div>
          <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">Events that can move prices</h2>
        </div>
        <LiveChip on={market.calendarSource === 'live'}>
          <Link to="/calendar" className="hover:text-glow">calendar →</Link>
        </LiveChip>
      </div>
      {events.length === 0 ? (
        <p className="mt-4 text-sm text-slate-500">No high-impact events left this week, or the calendar feed is not reachable.</p>
      ) : (
        <ul className="mt-3 divide-y divide-white/[0.05]">
          {events.map((e) => (
            <li key={`${e.title}-${e.date}`} className="flex items-center gap-3 py-2.5 text-[12.5px]">
              <CalendarClock size={13} className="shrink-0 text-rose" />
              <span className="mono w-9 shrink-0 text-[11px] text-slate-500">{e.country}</span>
              <span className="min-w-0 flex-1 truncate text-slate-100">{e.title}</span>
              <span className="mono shrink-0 text-[11px] text-slate-500">{fmtPhtDateTime(e.date)} PHT</span>
            </li>
          ))}
        </ul>
      )}
    </section>
  )
}
