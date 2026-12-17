import { useEffect, useState } from 'react'

export const ROUTES = [
  { path: '/', label: 'Overview' },
  { path: '/markets', label: 'Markets' },
  { path: '/crypto', label: 'Crypto' },
  { path: '/highlights', label: 'Highlights' },
  { path: '/ai', label: 'AI & Tech' },
  { path: '/security', label: 'Hacks & Security' },
  { path: '/news', label: 'News' },
  { path: '/calendar', label: 'Calendar' },
  { path: '/trading', label: 'Trading System' },
]

// '/login' is a full-screen page without the app header, so it is not in ROUTES.
const KNOWN = new Set([...ROUTES.map((r) => r.path), '/login'])

function normalize(pathname) {
  const p = String(pathname || '/').replace(/\/+$/, '') || '/'
  return KNOWN.has(p) ? p : '/'
}

export function navigate(to) {
  const [path, query] = String(to).split('?')
  const next = normalize(path) + (query ? `?${query}` : '')
  if (next === window.location.pathname + window.location.search) return
  window.history.pushState({}, '', next)
  window.scrollTo({ top: 0 })
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export function useRoute() {
  const [path, setPath] = useState(() => normalize(window.location.pathname))

  useEffect(() => {
    const onPop = () => setPath(normalize(window.location.pathname) + '')
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  return path
}
