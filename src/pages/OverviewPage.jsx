import { ArrowUpRight, CalendarClock } from 'lucide-react'
import { Hero } from '../components/Hero'
import { MoodPanel } from '../components/MoodPanel'
import { StatTiles } from '../components/StatTiles'
import { Watchlist } from '../components/Watchlist'
import { Movers } from '../components/Movers'
import { MacroPanel } from '../components/MacroPanel'
import { NewsPanel } from '../components/NewsPanel'
import { Countdown } from '../components/Countdown'
import { LiveChip } from '../components/PageHead'
import { Link } from '../components/Link'
import { TopStories } from '../components/TopStories'
import { SectorSentiment, MostMentioned } from '../components/SectorSentiment'
import { HighImpactWeek } from '../components/HighImpactWeek'
import { MarketMoodNews } from '../components/MarketMoodNews'
import { ROUTES } from '../lib/router'
import { fmtPhtDateTime } from '../lib/format'

function KeyEvents({ market }) {
  const live = market.calendarSource === 'live'
  const now = Date.now()
  const events = (market.calendar || []).filter((e) => e.date > now && e.impact === 'High').slice(0, 3)
  const halving = market.halving

  return (
    <section className="panel flex flex-col p-5 sm:p-6 lg:col-span-7">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="label">Key events · countdown · PHT</div>
          <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">What moves the market next</h2>
        </div>
        <LiveChip on={live}>
          <Link to="/calendar" className="hover:text-glow">
            Full calendar →
          </Link>
        </LiveChip>
      </div>

      <div className="mt-4 grid flex-1 gap-3 sm:grid-cols-2">
        {events.map((e) => (
          <div key={`${e.title}-${e.date}`} className="flex flex-col rounded-2xl border border-white/[0.06] bg-white/[0.02] p-4">
            <div className="flex items-center gap-2 text-[10.5px] text-slate-500">
              <CalendarClock size={12} className="text-rose" />
              <span className="font-semibold uppercase tracking-[0.14em] text-rose">High impact</span>
              <span className="mono ml-auto">{e.country}</span>
            </div>
            <div className="mt-1.5 font-display text-[14px] font-semibold leading-snug text-white">{e.title}</div>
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
        ))}

        {halving && (
          <div className="flex flex-col rounded-2xl border border-glow/15 bg-glow/[0.04] p-4">
            <div className="flex items-center gap-2 text-[10.5px] text-slate-500">
              <span className="text-[13px] leading-none text-glow">₿</span>
              <span className="font-semibold uppercase tracking-[0.14em] text-glow">Halving · est.</span>
              <span className="mono ml-auto">block {halving.height.toLocaleString('en-US')}</span>
            </div>
            <div className="mt-1.5 font-display text-[14px] font-semibold leading-snug text-white">Bitcoin Halving</div>
            <Countdown target={halving.eta} className="mt-3" />
            <div className="mono mt-2.5 text-[11px] text-slate-500">
              {Math.max(0, halving.blocksLeft).toLocaleString('en-US')} blocks left · target {halving.targetHeight.toLocaleString('en-US')}
            </div>
            <div className="mt-2 text-[11px] leading-relaxed text-slate-500">Block height comes from mempool.space. ETA uses a 10-minute block time.</div>
          </div>
        )}
      </div>

      {!events.length && !halving && (
        <p className="mt-4 text-xs leading-relaxed text-amber-300/80">The calendar feed is not reachable right now. It returns on the next refresh.</p>
      )}
    </section>
  )
}

function HighlightsTeaser({ market }) {
  const hl = market.highlights
  const items = (hl?.items || []).slice(0, 4)

  return (
    <section className="panel flex flex-col p-5 sm:p-6 lg:col-span-5">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <div className="label">Highlights this week</div>
          <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">Biggest stories by coverage</h2>
        </div>
        <LiveChip on={!!hl}>
          <Link to="/highlights" className="hover:text-glow">
            All highlights →
          </Link>
        </LiveChip>
      </div>

      {items.length === 0 ? (
        <p className="mt-4 text-xs leading-relaxed text-slate-500">
          Highlight ranking is not available right now. The News page still shows the latest headlines.
        </p>
      ) : (
        <ol className="mt-3 flex flex-1 flex-col justify-center divide-y divide-white/[0.05]">
          {items.map((n, i) => (
            <li key={n.id} className="flex items-start gap-3 py-2.5">
              <span className="mono w-5 shrink-0 text-[11px] font-semibold text-slate-600">#{i + 1}</span>
              <div className="min-w-0">
                <a
                  href={n.link}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="group font-display text-[12.5px] font-medium leading-snug text-slate-100 transition hover:text-glow"
                >
                  {n.title}
                </a>
                <div className="mt-1 flex flex-wrap items-center gap-2 text-[10.5px] text-slate-500">
                  <span>{n.coverage} {n.coverage === 1 ? 'outlet' : 'outlets'}</span>
                  <span className="h-0.5 w-0.5 rounded-full bg-slate-700" />
                  <span>{n.source}</span>
                </div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </section>
  )
}

function ExploreGrid() {
  const cards = ROUTES.filter((r) => r.path !== '/')
  return (
    <section className="panel p-5 sm:p-6">
      <div className="label">Explore</div>
      <h2 className="mt-1.5 font-display text-lg font-semibold tracking-tight text-white">More live desks</h2>
      <div className="mt-4 grid gap-2.5 sm:grid-cols-2 lg:grid-cols-4">
        {cards.map((r) => (
          <Link
            key={r.path}
            to={r.path}
            className="group flex items-center justify-between rounded-2xl border border-white/[0.06] bg-white/[0.02] px-4 py-3 text-[13px] font-medium text-slate-200 transition hover:border-glow/30 hover:bg-glow/[0.05] hover:text-glow"
          >
            {r.label}
            <ArrowUpRight size={14} className="text-slate-600 transition group-hover:text-glow" />
          </Link>
        ))}
      </div>
    </section>
  )
}

export function OverviewPage({ market, status, stream, refreshing, refresh, watchlist, onToggle, onSelect }) {
  return (
    <>
      <Hero market={market} status={status} stream={stream} refreshing={refreshing} refresh={refresh} />

      <div className="mx-auto max-w-[1440px] px-4 pt-4 sm:px-6 lg:px-8">
        <div className="rise-in">
          <MarketMoodNews market={market} />
        </div>
      </div>

      <div className="mx-auto max-w-[1440px] space-y-4 px-4 pb-14 pt-4 sm:px-6 lg:px-8">
        <div className="rise-in grid grid-cols-1 gap-4 lg:grid-cols-12">
          <MoodPanel market={market} />
          <StatTiles market={market} />
        </div>

        <div className="grid grid-cols-1 items-stretch gap-4 lg:grid-cols-12">
          <KeyEvents market={market} />
          <HighlightsTeaser market={market} />
        </div>

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
          <Movers market={market} onSelect={onSelect} className="lg:col-span-7" />
          <div className="lg:col-span-5">
            <Watchlist market={market} watchlist={watchlist} onToggle={onToggle} onSelect={onSelect} />
          </div>
        </div>

        <MacroPanel market={market} />
        <TopStories market={market} />

        <div className="grid grid-cols-1 items-start gap-4 lg:grid-cols-12">
          <div className="lg:col-span-7">
            <NewsPanel market={market} />
          </div>
          <div className="space-y-4 lg:col-span-5">
            <SectorSentiment market={market} />
            <MostMentioned market={market} />
            <HighImpactWeek market={market} />
          </div>
        </div>
        <ExploreGrid />
      </div>
    </>
  )
}
