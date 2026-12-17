import { useCallback, useEffect, useMemo, useState } from 'react'
import { useMarketData } from './hooks/useMarketData'
import { useRoute, navigate, ROUTES } from './lib/router'
import { isAuthed } from './lib/auth'
import { Header } from './components/Header'
import { CoinDrawer } from './components/CoinDrawer'
import { Footer } from './components/Footer'
import { OverviewPage } from './pages/OverviewPage'
import { MarketsPage } from './pages/MarketsPage'
import { CryptoPage } from './pages/CryptoPage'
import { HighlightsPage } from './pages/HighlightsPage'
import { AiTechPage } from './pages/AiTechPage'
import { SecurityPage } from './pages/SecurityPage'
import { NewsPage } from './pages/NewsPage'
import { CalendarPage } from './pages/CalendarPage'
import { LoginPage } from './pages/LoginPage'
import { TradingSystemPage } from './pages/TradingSystemPage'

const STORAGE_KEY = 'cpb:watchlist:v1'
const DEFAULT_WATCHLIST = ['BTC', 'ETH', 'SOL', 'ZEC', 'ADA', 'NEAR', 'SUI', 'ARB']

function readWatchlist() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (raw) {
      const parsed = JSON.parse(raw)
      if (Array.isArray(parsed) && parsed.every((s) => typeof s === 'string')) return parsed
    }
  } catch {
    /* storage can be blocked; fall back to defaults */
  }
  return DEFAULT_WATCHLIST
}

function RedirectToLogin() {
  useEffect(() => {
    navigate('/login')
  }, [])
  return null
}

/** Regular CryptoPulse pages: header, footer, live market data. */
function Shell({ route }) {
  const { market, status, stream, refreshing, refresh } = useMarketData()
  const [watchlist, setWatchlist] = useState(readWatchlist)
  const [selected, setSelected] = useState(null)

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(watchlist))
    } catch {
      /* ignore quota / privacy-mode errors */
    }
  }, [watchlist])

  const toggleWatch = useCallback((symbol) => {
    setWatchlist((prev) => (prev.includes(symbol) ? prev.filter((s) => s !== symbol) : [...prev, symbol]))
  }, [])

  const openCoin = useCallback((symbol) => setSelected(symbol), [])
  const closeCoin = useCallback(() => setSelected(null), [])

  const selectedCoin = useMemo(
    () => (selected ? market.coins.find((c) => c.symbol === selected) || null : null),
    [selected, market.coins],
  )

  const drawerCoin = selectedCoin ? { ...selectedCoin, source: market.source } : null

  const shared = { market, status, stream, refreshing, refresh, watchlist, onToggle: toggleWatch, onSelect: openCoin }

  let page
  switch (route) {
    case '/markets':
      page = <MarketsPage {...shared} />
      break
    case '/crypto':
      page = <CryptoPage {...shared} />
      break
    case '/highlights':
      page = <HighlightsPage {...shared} />
      break
    case '/ai':
      page = <AiTechPage {...shared} />
      break
    case '/security':
      page = <SecurityPage {...shared} />
      break
    case '/news':
      page = <NewsPage {...shared} />
      break
    case '/calendar':
      page = <CalendarPage {...shared} />
      break
    default:
      page = <OverviewPage {...shared} />
  }

  return (
    <div className="relative min-h-screen">
      <Header
        market={market}
        status={status}
        refreshing={refreshing}
        refresh={refresh}
        onSelectCoin={openCoin}
        route={route}
      />

      <main key={route + window.location.search}>{page}</main>

      <Footer market={market} />

      {drawerCoin && (
        <CoinDrawer
          coin={drawerCoin}
          starred={watchlist.includes(drawerCoin.symbol)}
          onToggle={toggleWatch}
          onClose={closeCoin}
        />
      )}
    </div>
  )
}

export default function App() {
  const route = useRoute()

  useEffect(() => {
    window.scrollTo(0, 0)
  }, [route])

  useEffect(() => {
    const titles = { '/login': 'Log in', '/trading': 'Trading System' }
    const r = ROUTES.find((x) => x.path === route)
    document.title = `${titles[route] || r?.label || 'Overview'} · CryptoPulse Bisaya`
  }, [route])

  // The login and trading pages have their own fixed dark look; drop the light theme there.
  useEffect(() => {
    if (route === '/login' || route === '/trading') document.documentElement.removeAttribute('data-theme')
  }, [route])

  if (route === '/login') return <LoginPage />
  if (route === '/trading') return isAuthed() ? <TradingSystemPage /> : <RedirectToLogin />
  return <Shell route={route} />
}
