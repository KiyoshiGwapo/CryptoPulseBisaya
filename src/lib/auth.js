/**
 * Simple client-side gate for the Trading System page.
 * No database and no server check: the credentials live in this file only.
 */

const STORAGE_KEY = 'cpb:ts:auth'

export const DEFAULT_USERNAME = 'jcals321'
export const DEFAULT_PASSWORD = 'Jeremiah#4'

export function isAuthed() {
  try {
    const raw = localStorage.getItem(STORAGE_KEY)
    if (!raw) return false
    const data = JSON.parse(raw)
    return Boolean(data && data.user === DEFAULT_USERNAME && typeof data.at === 'number')
  } catch {
    return false
  }
}

export function signIn(username, password) {
  if (String(username || '').trim() !== DEFAULT_USERNAME) return false
  if (String(password || '') !== DEFAULT_PASSWORD) return false
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify({ user: DEFAULT_USERNAME, at: Date.now() }))
  } catch {
    /* storage blocked: the session lasts for this page view only */
  }
  return true
}

export function signOut() {
  try {
    localStorage.removeItem(STORAGE_KEY)
  } catch {
    /* ignore */
  }
}
