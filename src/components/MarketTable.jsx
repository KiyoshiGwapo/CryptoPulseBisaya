import { useMemo, useState } from 'react'
import { ArrowDown, ArrowUp, ChevronsUpDown, Search, Star, X } from 'lucide-react'
import { fmtPrice, fmtUsdCompact } from '../lib/format'
import { CoinChip, PanelHead, Pct, Sparkline } from './ui'

const TABS = [
  { id: 'all', label: 'All coins' },
  { id: 'watch', label: 'Watchlist' },
  { id: 'gainers', label: 'Gainers' },
  { id: 'losers', label: 'Losers' },
]

const COLUMNS = [
  {
    key: 'rank',
    label: '#',
    sortable: true,
    align: 'left',
    cell: 'hidden w-10 whitespace-nowrap px-2 py-3 pl-5 pr-2 mono text-[11.5px] text-slate-500 sm:table-cell sm:w-12 sm:pl-6 sm:pr-3',
  },
  { key: 'name', label: 'Coin', sortable: true, align: 'left', cell: 'py-3 pl-3 pr-1 sm:px-3 sm:pl-3' },
  { key: 'price', label: 'Price', sortable: true, align: 'right', cell: 'whitespace-nowrap px-1.5 py-3 text-right sm:px-3' },
  {
    key: 'change1h',
    label: '1h',
    sortable: true,
    align: 'right',
    cell: 'hidden whitespace-nowrap px-3 py-3 text-right md:table-cell',
  },
  { key: 'change24h', label: '24h', sortable: true, align: 'right', cell: 'whitespace-nowrap py-3 pl-1.5 pr-3 text-right sm:px-3' },
  {
    key: 'change7d',
    label: '7d',
    sortable: true,
    align: 'right',
    cell: 'hidden whitespace-nowrap px-3 py-3 text-right sm:table-cell',
  },
  {
    key: 'marketCap',
    label: 'Market cap',
    sortable: true,
    align: 'right',
    cell: 'hidden whitespace-nowrap px-3 py-3 text-right lg:table-cell',
  },
  {
    key: 'volume24h',
    label: 'Volume 24h',
    sortable: true,
    align: 'right',
    cell: 'hidden whitespace-nowrap px-3 py-3 text-right xl:table-cell',
  },
  { key: 'spark', label: 'Last 7 days', sortable: false, align: 'right', cell: 'hidden px-3 py-3 sm:table-cell' },
  { key: 'star', label: '', sortable: false, align: 'right', cell: 'hidden w-9 whitespace-nowrap px-2 py-3 pr-4 text-right sm:table-cell sm:pr-6' },
]

const DEFAULT_SORT = {
  all: { key: 'rank', dir: 'asc' },
  watch: { key: 'rank', dir: 'asc' },
  gainers: { key: 'change24h', dir: 'desc' },
  losers: { key: 'change24h', dir: 'asc' },
}

export function MarketTable({ market, watchlist, onToggle, onSelect, className = '' }) {
  const [tab, setTab] = useState('all')
  const [query, setQuery] = useState('')
  const [sort, setSort] = useState(DEFAULT_SORT.all)

  const counts = useMemo(() => {
    const coins = market.coins
    return {
      all: coins.length,
      watch: coins.filter((c) => watchlist.includes(c.symbol)).length,
      gainers: coins.filter((c) => c.change24h > 0).length,
      losers: coins.filter((c) => c.change24h < 0).length,
    }
  }, [market.coins, watchlist])

  const rows = useMemo(() => {
    const q = query.trim().toLowerCase()
    let list = market.coins
    if (tab === 'watch') list = list.filter((c) => watchlist.includes(c.symbol))
    if (tab === 'gainers') list = list.filter((c) => c.change24h > 0)
    if (tab === 'losers') list = list.filter((c) => c.change24h < 0)
    if (q) list = list.filter((c) => c.name.toLowerCase().includes(q) || c.symbol.toLowerCase().includes(q))

    const dir = sort.dir === 'asc' ? 1 : -1
    return [...list].sort((a, b) => {
      if (sort.key === 'name') return a.name.localeCompare(b.name) * dir
      const av = a[sort.key] ?? 0
      const bv = b[sort.key] ?? 0
      if (av === bv) return (a.rank ?? 0) - (b.rank ?? 0)
      return (av - bv) * dir
    })
  }, [market.coins, watchlist, tab, query, sort])

  const selectTab = (id) => {
    setTab(id)
    setSort(DEFAULT_SORT[id])
  }

  const toggleSort = (key) => {
    setSort((prev) =>
      prev.key === key
        ? { key, dir: prev.dir === 'asc' ? 'desc' : 'asc' }
        : { key, dir: key === 'name' || key === 'rank' ? 'asc' : 'desc' },
    )
  }

  const alignCls = (align) => (align === 'right' ? 'text-right' : 'text-left')

  return (
    <section id="markets" className={`panel scroll-mt-28 overflow-hidden ${className}`}>
      <div className="p-5 pb-3 sm:p-6 sm:pb-3">
        <PanelHead
          label="Market table · top 100"
          title="All coins, ranked"
          sub="Sort by any column. Tap a row for the coin detail card."
        />

        <div className="mt-5 flex flex-col gap-3 xl:flex-row xl:items-center xl:justify-between">
          <div className="no-scrollbar -mx-1 flex gap-1 overflow-x-auto rounded-xl border border-white/[0.06] bg-white/[0.02] p-1">
            {TABS.map((t) => (
              <button
                key={t.id}
                type="button"
                onClick={() => selectTab(t.id)}
                className={`inline-flex shrink-0 items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition ${
                  tab === t.id
                    ? 'bg-glow text-void shadow-[0_4px_18px_-6px_rgba(201,246,79,0.7)]'
                    : 'text-slate-400 hover:text-white'
                }`}
              >
                {t.label}
                <span
                  className={`mono rounded-md px-1 py-0.5 text-[10px] leading-none ${
                    tab === t.id ? 'bg-black/15 text-void' : 'bg-white/[0.06] text-slate-500'
                  }`}
                >
                  {counts[t.id]}
                </span>
              </button>
            ))}
          </div>

          <div className="flex items-center gap-2 rounded-xl border border-white/10 bg-white/[0.03] px-3 py-2 transition focus-within:border-glow/40 xl:w-64">
            <Search size={14} className="shrink-0 text-slate-500" />
            <input
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search coins…"
              aria-label="Search coins in the market table"
              className="w-full min-w-0 bg-transparent text-[13px] text-white outline-none placeholder:text-slate-500"
            />
            {query && (
              <button type="button" onClick={() => setQuery('')} aria-label="Clear coin search" className="text-slate-500 hover:text-white">
                <X size={13} />
              </button>
            )}
          </div>
        </div>
      </div>

      <div className="thin-scroll max-h-[640px] overflow-auto border-t border-white/[0.06]">
        <table className="w-full border-collapse text-[13px] sm:min-w-[760px]">
          <thead className="sticky top-0 z-10 bg-[#0b1016]/95 backdrop-blur-xl">
            <tr className="border-b border-white/[0.07]">
              {COLUMNS.map((col) => (
                <th
                  key={col.key}
                  scope="col"
                  className={`py-3 text-[10px] font-semibold uppercase tracking-[0.14em] text-slate-500 ${alignCls(col.align)} ${
                    col.cell
                  } ${col.sortable ? 'cursor-pointer select-none' : ''}`}
                >
                  {col.sortable ? (
                    <button
                      type="button"
                      onClick={() => toggleSort(col.key)}
                      className={`inline-flex items-center gap-1 transition hover:text-white ${
                        col.align === 'right' ? 'flex-row-reverse' : ''
                      } ${sort.key === col.key ? 'text-glow' : ''}`}
                    >
                      {col.label}
                      {sort.key === col.key ? (
                        sort.dir === 'asc' ? (
                          <ArrowUp size={11} />
                        ) : (
                          <ArrowDown size={11} />
                        )
                      ) : (
                        <ChevronsUpDown size={11} className="opacity-40" />
                      )}
                    </button>
                  ) : (
                    col.label
                  )}
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {rows.length === 0 ? (
              <tr>
                <td colSpan={COLUMNS.length} className="px-6 py-14 text-center">
                  <p className="font-display text-sm font-semibold text-white">
                    {tab === 'watch' ? 'No watched coins here yet' : 'No coins match your filters'}
                  </p>
                  <p className="mt-1 text-xs text-slate-500">
                    {tab === 'watch'
                      ? 'Tap the star on any coin in “All coins” to add it to your watchlist.'
                      : 'Try another search or reset the filters.'}
                  </p>
                  <button
                    type="button"
                    onClick={() => {
                      setQuery('')
                      selectTab('all')
                    }}
                    className="mt-4 rounded-xl border border-glow/30 bg-glow/10 px-3.5 py-2 text-xs font-semibold text-glow transition hover:bg-glow/20"
                  >
                    Show all coins
                  </button>
                </td>
              </tr>
            ) : (
              rows.map((c) => {
                const starred = watchlist.includes(c.symbol)
                return (
                  <tr
                    key={c.symbol}
                    onClick={() => onSelect(c.symbol)}
                    className="cursor-pointer border-b border-white/[0.04] transition last:border-0 hover:bg-white/[0.035]"
                  >
                    <td className={`${COLUMNS[0].cell}`}>{c.rank}</td>
                    <td className={COLUMNS[1].cell}>
                      <div className="flex items-center gap-2 sm:gap-2.5">
                        <CoinChip coin={c} size="sm" />
                        <div className="min-w-0">
                          <div className="max-w-[80px] truncate text-[13px] font-medium text-white sm:max-w-none">
                            {c.name}
                          </div>
                          <div className="mono text-[10.5px] text-slate-500">{c.symbol}</div>
                        </div>
                      </div>
                    </td>
                    <td className={`${COLUMNS[2].cell} mono text-[12.5px] text-slate-100 sm:text-[13px]`}>
                      {fmtPrice(c.price)}
                    </td>
                    <td className={COLUMNS[3].cell}>
                      <Pct value={c.change1h} className="text-[12.5px]" />
                    </td>
                    <td className={COLUMNS[4].cell}>
                      <Pct value={c.change24h} chip />
                    </td>
                    <td className={COLUMNS[5].cell}>
                      <Pct value={c.change7d} className="text-[12.5px]" />
                    </td>
                    <td className={`${COLUMNS[6].cell} mono text-[12.5px] text-slate-300`}>
                      {fmtUsdCompact(c.marketCap)}
                    </td>
                    <td className={`${COLUMNS[7].cell} mono text-[12.5px] text-slate-400`}>
                      {fmtUsdCompact(c.volume24h)}
                    </td>
                    <td className={COLUMNS[8].cell}>
                      <div className="flex justify-end">
                        <Sparkline
                          data={c.sparkline}
                          width={96}
                          height={30}
                          color={c.change7d >= 0 ? '#c9f64f' : '#fb7185'}
                        />
                      </div>
                    </td>
                    <td className={COLUMNS[9].cell}>
                      <button
                        type="button"
                        aria-label={starred ? `Remove ${c.name} from watchlist` : `Add ${c.name} to watchlist`}
                        title={starred ? 'Remove from watchlist' : 'Add to watchlist'}
                        onClick={(e) => {
                          e.stopPropagation()
                          onToggle(c.symbol)
                        }}
                        className={`rounded-lg p-1.5 transition hover:bg-white/[0.06] ${
                          starred ? 'text-glow' : 'text-slate-600 hover:text-glow'
                        }`}
                      >
                        <Star size={15} fill={starred ? 'currentColor' : 'none'} />
                      </button>
                    </td>
                  </tr>
                )
              })
            )}
          </tbody>
        </table>
      </div>

      <div className="flex flex-wrap items-center justify-between gap-2 border-t border-white/[0.06] px-5 py-3 text-[11px] text-slate-500 sm:px-6">
        <span>
          Showing <span className="mono text-slate-300">{rows.length}</span> of{' '}
          <span className="mono text-slate-300">{market.coins.length}</span> coins
        </span>
        <span>
          {market.source === 'live'
            ? 'Live prices · market data refreshed every minute · ticks streamed every second'
            : 'Sample data · refreshes when the live feed is back'}
        </span>
      </div>
    </section>
  )
}
