import { useCallback, useEffect, useMemo, useState, useSyncExternalStore } from 'react'
import { useMarketData } from './hooks/useMarketData'
import { useRoute, navigate, ROUTES } from './lib/router'
import { isAuthed } from './lib/auth'
import { Header } from './components/Header'
import { CoinDrawer } from './components/CoinDrawer'
import { Footer } from './components/Footer'
import { AlertWatcher } from './components/AlertWatcher'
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
import { getWatchlistSnapshot, subscribeWatchlist, toggleWatch } from './lib/watchlist'

function RedirectToLogin() {
  useEffect(() => {
    navigate('/login')
  }, [])
  return null
}

/** Regular CryptoPulse pages: header, footer, live market data. */
function Shell({ route }) {
  const { market, status, stream, refreshing, refresh } = useMarketData()
  const watchlist = useSyncExternalStore(subscribeWatchlist, getWatchlistSnapshot)
  const [selected, setSelected] = useState(null)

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
          news={market.news || []}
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

  let page
  if (route === '/login') page = <LoginPage />
  else if (route === '/trading') page = isAuthed() ? <TradingSystemPage /> : <RedirectToLogin />
  else page = <Shell route={route} />

  return (
    <>
      {/* Price + funding alert checks run on every page while this tab is open */}
      <AlertWatcher />
      {page}
    </>
  )
}
