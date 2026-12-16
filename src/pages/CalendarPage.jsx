import { useMemo, useState } from 'react'
import { PageHead, LiveChip, useNow } from '../components/PageHead'
import { Countdown } from '../components/Countdown'
import { fmtPhtDate, fmtPhtDateTime, fmtPhtDay, fmtPhtTime, phtDayKeyOf } from '../lib/format'

const IMPACTS = ['all', 'High', 'Medium', 'Low']

const impactCls = {
  High: 'border-rose/25 bg-rose/10 text-rose',
  Medium: 'border-amber-400/25 bg-amber-400/10 text-amber-300',
  Low: 'border-white/10 bg-white/[0.04] text-slate-400',
}

function ImpactBadge({ impact }) {
  const cls = impactCls[impact] || impactCls.Low
  return <span className={`inline-flex rounded-md border px-1.5 py-0.5 text-[9.5px] font-semibold uppercase tracking-[0.1em] ${cls}`}>{impact}</span>
}

function EventCard({ e }) {
  return (
    <div className="flex flex-col rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
      <div className="flex items-center gap-2 text-[10.5px]">
        <ImpactBadge impact={e.impact} />
        <span className="mono text-slate-500">{e.country}</span>
        <span className="mono ml-auto text-slate-600">{fmtPhtDate(e.date)}</span>
      </div>
      <div className="mt-2 font-display text-[14px] font-semibold leading-snug text-white">{e.title}</div>
      <Countdown target={e.date} className="mt-3" />
      <div className="mono mt-2.5 text-[11px] text-slate-500">{fmtPhtDateTime(e.date)} PHT</div>
      {(e.forecast || e.previous) && (
        <div className="mt-2 flex flex-wrap gap-2 text-[11px] text-slate-400">
          {e.forecast && (
            <span className="rounded-md border border-white/[0.07] bg-white/[0.03] px-1.5 py-0.5">
              F <span className="mono text-slate-200">{e.forecast}</span>
            </span>
          )}
          {e.previous && (
            <span className="rounded-md border border-white/[0.07] bg-white/[0.03] px-1.5 py-0.5">
              P <span className="mono text-slate-200">{e.previous}</span>
            </span>
          )}
        </div>
      )}
    </div>
  )
}

export function CalendarPage({ market, status, stream }) {
  const now = useNow(1000)
  const [impact, setImpact] = useState('all')
  const [currency, setCurrency] = useState('all')

  const events = market.calendar || []
  const halving = market.halving
  const live = market.calendarSource === 'live'

  const currencies = useMemo(() => ['all', ...new Set(events.map((e) => e.country).filter(Boolean))], [events])

  const upcomingHigh = useMemo(
    () => events.filter((e) => e.impact === 'High' && e.date > now).slice(0, 3),
    [events, now],
  )

  const filtered = useMemo(
    () =>
      events.filter((e) => {
        if (impact !== 'all' && e.impact !== impact) return false
        if (currency !== 'all' && e.country !== currency) return false
        return true
      }),
    [events, impact, currency],
  )

  const days = useMemo(() => {
    const map = new Map()
    for (const e of filtered) {
      const key = phtDayKeyOf(e.date)
      if (!map.has(key)) map.set(key, [])
      map.get(key).push(e)
    }
    return [...map.entries()].map(([key, list]) => ({ key, label: fmtPhtDay(list[0].date), events: list }))
  }, [filtered])

  return (
    <>
      <PageHead
        badge="CALENDAR"
        title="Economic Calendar."
        highlight="Countdown to the next move."
        sub="Countdowns to high-impact releases, past results and this week's schedule. All times are Philippine time (PHT). The halving countdown uses the live Bitcoin block height."
        updatedAt={market.updatedAt}
        stream={stream}
        status={status}
      />

      <div className="mx-auto max-w-[1440px] space-y-4 px-4 pb-14 sm:px-6 lg:px-8">
        <div className="flex flex-wrap items-center gap-2.5">
          <LiveChip on={live}>{live ? `Live · ${market.calendarProvider || 'ForexFactory'}` : 'Calendar offline'}</LiveChip>
          <span className="chip">All times PHT (UTC+8)</span>
          {events.length > 0 && <span className="chip">{events.length} releases this week</span>}
        </div>

        {!live && (
          <p className="rounded-2xl border border-amber-400/20 bg-amber-400/[0.06] px-4 py-3 text-xs leading-relaxed text-amber-200/90">
            The economic calendar feed is not reachable right now. It comes back on the next refresh. The halving countdown below stays live.
          </p>
        )}

        <section className="space-y-3">
          <div className="label">Countdowns</div>
          <div className="grid gap-3 md:grid-cols-2 xl:grid-cols-4">
            {upcomingHigh.map((e) => (
              <EventCard key={`${e.title}-${e.date}`} e={e} />
            ))}

            {halving && (
              <div className="flex flex-col rounded-2xl border border-glow/15 bg-glow/[0.04] p-4">
                <div className="flex items-center gap-2 text-[10.5px]">
                  <span className="text-[14px] leading-none text-glow">₿</span>
                  <span className="font-semibold uppercase tracking-[0.12em] text-glow">Halving · est.</span>
                  <span className="mono ml-auto text-slate-500">block {halving.height.toLocaleString('en-US')}</span>
                </div>
                <div className="mt-2 font-display text-[14px] font-semibold leading-snug text-white">Bitcoin Halving</div>
                <Countdown target={halving.eta} className="mt-3" />
                <div className="mono mt-2.5 text-[11px] text-slate-500">
                  {fmtPhtDateTime(halving.eta)} PHT · {Math.max(0, halving.blocksLeft).toLocaleString('en-US')} blocks left
                </div>
                <div className="mt-2 text-[11px] leading-relaxed text-slate-500">
                  Bitcoin block reward halves: new supply drops by 50%. ETA uses the live height and a 10-minute block time.
                </div>
              </div>
            )}
          </div>
          {upcomingHigh.length === 0 && !halving && (
            <p className="text-xs text-slate-500">No upcoming countdowns in the current feed.</p>
          )}
        </section>

        <section className="panel p-5 sm:p-6">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <div className="label">This week</div>
              <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">Releases and events</h2>
              <p className="mt-1 text-xs leading-relaxed text-slate-500">
                Weekly data from the {market.calendarProvider || 'calendar'} feed. Actual values appear when the source publishes them. Impact labels come from the source or from event names.
              </p>
            </div>
            <LiveChip on={live}>{live ? 'Refreshes every 5 min' : 'Offline'}</LiveChip>
          </div>

          <div className="mt-4 flex flex-col gap-3 lg:flex-row lg:items-center lg:justify-between">
            <div className="flex flex-wrap items-center gap-1.5">
              {IMPACTS.map((i) => (
                <button
                  key={i}
                  type="button"
                  onClick={() => setImpact(i)}
                  className={`rounded-full border px-3 py-1 text-[11.5px] font-medium transition ${
                    impact === i
                      ? 'border-glow/40 bg-glow/15 text-glow'
                      : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-white'
                  }`}
                >
                  {i === 'all' ? 'All impact' : i}
                </button>
              ))}
            </div>
            <div className="no-scrollbar flex max-w-full items-center gap-1.5 overflow-x-auto">
              {currencies.map((c) => (
                <button
                  key={c}
                  type="button"
                  onClick={() => setCurrency(c)}
                  className={`mono shrink-0 rounded-full border px-2.5 py-1 text-[11px] font-medium transition ${
                    currency === c
                      ? 'border-glow/40 bg-glow/15 text-glow'
                      : 'border-white/[0.08] bg-white/[0.02] text-slate-400 hover:border-white/20 hover:text-white'
                  }`}
                >
                  {c === 'all' ? 'ALL' : c}
                </button>
              ))}
            </div>
          </div>

          {days.length === 0 ? (
            <p className="mt-5 text-sm text-slate-500">
              {events.length === 0 ? 'No calendar events are available right now.' : 'No events match these filters.'}
            </p>
          ) : (
            <div className="thin-scroll mt-4 overflow-x-auto">
              <table className="w-full min-w-[720px] border-collapse text-left text-[12.5px]">
                <thead>
                  <tr className="border-b border-white/[0.07] text-[10px] uppercase tracking-[0.14em] text-slate-500">
                    <th className="py-2.5 pr-4 font-semibold">Time (PHT)</th>
                    <th className="py-2.5 pr-4 font-semibold">Cur</th>
                    <th className="py-2.5 pr-4 font-semibold">Impact</th>
                    <th className="py-2.5 pr-4 font-semibold">Event</th>
                    <th className="py-2.5 pr-4 text-right font-semibold">Actual</th>
                    <th className="py-2.5 pr-4 text-right font-semibold">Forecast</th>
                    <th className="py-2.5 text-right font-semibold">Previous</th>
                  </tr>
                </thead>
                <tbody>
                  {days.map((d) => (
                    <FragmentGroup key={d.key} day={d} now={now} />
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </>
  )
}

function FragmentGroup({ day, now }) {
  return (
    <>
      <tr>
        <td colSpan={7} className="pb-2 pt-5 font-display text-[12px] font-semibold text-slate-300">
          {day.label}
          <span className="mono ml-2 text-[10.5px] font-normal text-slate-600">{day.events.length} events</span>
        </td>
      </tr>
      {day.events.map((e) => {
        const past = e.date < now
        return (
          <tr key={`${e.title}-${e.date}`} className={`border-b border-white/[0.04] transition hover:bg-white/[0.025] ${past ? 'opacity-55' : ''}`}>
            <td className="mono whitespace-nowrap py-2.5 pr-4 text-[11.5px] text-slate-400">{fmtPhtTime(e.date)}</td>
            <td className="mono whitespace-nowrap py-2.5 pr-4 text-[11.5px] text-slate-300">{e.country}</td>
            <td className="whitespace-nowrap py-2.5 pr-4">
              <ImpactBadge impact={e.impact} />
            </td>
            <td className="py-2.5 pr-4 text-slate-200">{e.title}</td>
            <td className="mono whitespace-nowrap py-2.5 pr-4 text-right text-slate-100">{e.actual || <span className="text-slate-700">—</span>}</td>
            <td className="mono whitespace-nowrap py-2.5 pr-4 text-right text-slate-400">{e.forecast || <span className="text-slate-700">—</span>}</td>
            <td className="mono whitespace-nowrap py-2 text-right text-slate-400">{e.previous || <span className="text-slate-700">—</span>}</td>
          </tr>
        )
      })}
    </>
  )
}
