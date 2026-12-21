import { useEffect, useState, useSyncExternalStore } from 'react'
import { Activity, Bell, Download, Moon, RefreshCw, Sun } from 'lucide-react'
import { fmtClock, fmtPriceShort } from '../lib/format'
import { ROUTES, navigate } from '../lib/router'
import { CoinChip, Pct } from './ui'
import { AlertsModal } from './AlertsModal'
import { getAlertSnapshot, subscribeAlerts } from '../lib/alerts'

function useClock() {
  const [now, setNow] = useState(() => new Date())
  useEffect(() => {
    const t = setInterval(() => setNow(new Date()), 1000)
    return () => clearInterval(t)
  }, [])
  return now
}

function StatusPill({ status }) {
  const map = {
    live: { text: 'LIVE', dot: 'bg-glow', ring: 'border-glow/25 bg-glow/[0.08] text-glow' },
    loading: { text: 'SYNCING', dot: 'bg-amber-400', ring: 'border-amber-400/25 bg-amber-400/[0.08] text-amber-300' },
    sample: { text: 'SAMPLE DATA', dot: 'bg-amber-400', ring: 'border-amber-400/25 bg-amber-400/[0.08] text-amber-300' },
  }
  const s = map[status] || map.sample
  return (
    <span className={`inline-flex items-center gap-2 rounded-full border px-2.5 py-1 text-[10.5px] font-semibold tracking-[0.14em] ${s.ring}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${s.dot} ${status === 'live' ? 'live-dot' : ''}`} />
      {s.text}
    </span>
  )
}

function onNavClick(e, path) {
  if (e.metaKey || e.ctrlKey || e.shiftKey || e.altKey || e.button !== 0) return
  e.preventDefault()
  navigate(path)
}

function ThemeButton() {
  const [light, setLight] = useState(() => document.documentElement.getAttribute('data-theme') === 'light')
  const toggle = () => {
    const next = light ? 'dark' : 'light'
    document.documentElement.setAttribute('data-theme', next)
    try {
      localStorage.setItem('cpb:theme', next)
    } catch {
      /* private mode */
    }
    setLight(!light)
  }
  return (
    <button
      type="button"
      onClick={toggle}
      aria-label="Toggle light or dark theme"
      title="Light / dark"
      className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-300 transition hover:border-glow/40 hover:text-glow"
    >
      {light ? <Moon size={15} /> : <Sun size={15} />}
    </button>
  )
}

/** Shows an Install button only when the browser offers the install prompt (PWA). */
function useInstallPrompt() {
  const [evt, setEvt] = useState(null)
  useEffect(() => {
    const onPrompt = (e) => {
      e.preventDefault()
      setEvt(e)
    }
    const onInstalled = () => setEvt(null)
    window.addEventListener('beforeinstallprompt', onPrompt)
    window.addEventListener('appinstalled', onInstalled)
    return () => {
      window.removeEventListener('beforeinstallprompt', onPrompt)
      window.removeEventListener('appinstalled', onInstalled)
    }
  }, [])
  const install = async () => {
    if (!evt) return
    evt.prompt()
    try {
      await evt.userChoice
    } catch {
      /* ignore */
    }
    setEvt(null)
  }
  return [evt, install]
}

export function Header({ market, status, refreshing, refresh, onSelectCoin, route = '/' }) {
  const now = useClock()
  const utc = new Date(now.getTime() + now.getTimezoneOffset() * 60000)
  const tickerCoins = market.coins.slice(0, 16)
  const alerts = useSyncExternalStore(subscribeAlerts, getAlertSnapshot)
  const [alertsOpen, setAlertsOpen] = useState(false)
  const [installEvt, install] = useInstallPrompt()

  return (
    <header className="sticky top-0 z-40">
      <div className="border-b border-white/[0.06] bg-void/80 backdrop-blur-xl">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center gap-4 px-4 sm:px-6 lg:px-8">
          <a href="/" onClick={(e) => onNavClick(e, '/')} className="flex shrink-0 items-center gap-2.5">
            <span className="grid h-9 w-9 place-items-center rounded-xl bg-gradient-to-br from-glow to-glow-2 text-void shadow-[0_0_24px_-4px_rgba(201,246,79,0.55)]">
              <Activity size={18} strokeWidth={2.6} />
            </span>
            <span className="leading-none">
              <span className="block font-display text-[15px] font-bold tracking-tight text-white">CryptoPulse</span>
              <span className="mt-0.5 block text-[9.5px] font-semibold uppercase tracking-[0.28em] text-glow/80">Bisaya</span>
            </span>
          </a>

          <nav className="no-scrollbar -mx-1 hidden min-w-0 flex-1 items-center gap-1 overflow-x-auto rounded-full border border-white/[0.07] bg-white/[0.025] p-1 lg:mx-4 lg:flex">
            {ROUTES.map((item) => {
              const active = route === item.path
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => onNavClick(e, item.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-[13px] font-medium transition ${
                    active
                      ? 'bg-glow font-semibold text-void shadow-[0_0_22px_-6px_rgba(201,246,79,0.6)]'
                      : 'text-slate-400 hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              )
            })}
          </nav>

          <div className="ml-auto flex items-center gap-2.5 lg:ml-0">
            <span className="mono hidden text-[11px] text-slate-500 xl:inline-flex xl:items-center xl:gap-2">
              <span className="h-3 w-px bg-white/10" />
              LOCAL {fmtClock(now)}
              <span className="text-slate-700">/</span>
              UTC {fmtClock(utc)}
            </span>
            <StatusPill status={status} />
            <button
              type="button"
              onClick={() => setAlertsOpen(true)}
              aria-label="Price and funding alerts"
              title="Alerts"
              className="relative grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-300 transition hover:border-glow/40 hover:text-glow"
            >
              <Bell size={15} />
              {alerts.alerts.length > 0 && (
                <span className="mono absolute -right-1 -top-1 grid h-4 min-w-4 place-items-center rounded-full bg-glow px-1 text-[9px] font-bold leading-none text-void">
                  {alerts.alerts.length}
                </span>
              )}
            </button>
            {installEvt && (
              <button
                type="button"
                onClick={install}
                aria-label="Install app"
                title="Install CryptoPulse as an app"
                className="hidden h-9 items-center gap-1.5 rounded-xl border border-glow/30 bg-glow/10 px-3 text-[11px] font-semibold text-glow transition hover:bg-glow/20 sm:inline-flex"
              >
                <Download size={14} /> Install
              </button>
            )}
            <button
              type="button"
              onClick={refresh}
              disabled={refreshing}
              aria-label="Refresh market data"
              title="Refresh market data"
              className="grid h-9 w-9 place-items-center rounded-xl border border-white/10 bg-white/[0.03] text-slate-300 transition hover:border-glow/40 hover:text-glow disabled:opacity-60"
            >
              <RefreshCw size={15} className={refreshing ? 'spin-slow' : ''} />
            </button>
            <ThemeButton />
          </div>
        </div>

        {/* Compact nav row for tablet and phone */}
        <div className="mx-auto max-w-[1440px] px-4 pb-3 sm:px-6 lg:hidden lg:px-8">
          <nav className="no-scrollbar flex items-center gap-1 overflow-x-auto rounded-full border border-white/[0.07] bg-white/[0.025] p-1">
            {ROUTES.map((item) => {
              const active = route === item.path
              return (
                <a
                  key={item.path}
                  href={item.path}
                  onClick={(e) => onNavClick(e, item.path)}
                  aria-current={active ? 'page' : undefined}
                  className={`shrink-0 rounded-full px-3.5 py-1.5 text-[12.5px] font-medium transition ${
                    active ? 'bg-glow font-semibold text-void' : 'text-slate-400 hover:bg-white/[0.04] hover:text-white'
                  }`}
                >
                  {item.label}
                </a>
              )
            })}
          </nav>
        </div>
      </div>

      {/* Live ticker tape */}
      <div className="marquee overflow-hidden border-b border-white/[0.05] bg-black/30 backdrop-blur-md">
        <div className="marquee-track py-2">
          {[0, 1].map((copy) => (
            <div key={copy} className="flex shrink-0 items-center" aria-hidden={copy === 1}>
              {tickerCoins.map((c) => (
                <button
                  key={`${copy}-${c.symbol}`}
                  type="button"
                  onClick={() => onSelectCoin(c.symbol)}
                  tabIndex={copy === 1 ? -1 : 0}
                  className="flex items-center gap-2 whitespace-nowrap px-4 text-xs transition hover:opacity-80"
                >
                  <CoinChip coin={c} size="xxs" />
                  <span className="font-display text-[11px] font-bold tracking-wide text-slate-200">{c.symbol}</span>
                  <span className="mono text-[11.5px] text-slate-400">{fmtPriceShort(c.price)}</span>
                  <Pct value={c.change24h} className="text-[11px]" />
                  <span className="ml-2 h-1 w-1 rounded-full bg-white/10" />
                </button>
              ))}
            </div>
          ))}
        </div>
      </div>

      <AlertsModal open={alertsOpen} onClose={() => setAlertsOpen(false)} />
    </header>
  )
}
