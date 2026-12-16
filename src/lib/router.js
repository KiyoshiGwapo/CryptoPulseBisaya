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
]

const KNOWN = new Set(ROUTES.map((r) => r.path))

function normalize(pathname) {
  const p = String(pathname || '/').replace(/\/+$/, '') || '/'
  return KNOWN.has(p) ? p : '/'
}

export function navigate(to) {
  const next = normalize(to)
  if (next === normalize(window.location.pathname)) return
  window.history.pushState({}, '', next)
  window.dispatchEvent(new PopStateEvent('popstate'))
}

export function useRoute() {
  const [path, setPath] = useState(() => normalize(window.location.pathname))

  useEffect(() => {
    const onPop = () => setPath(normalize(window.location.pathname))
    window.addEventListener('popstate', onPop)
    return () => window.removeEventListener('popstate', onPop)
  }, [])

  return path
}
