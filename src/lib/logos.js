/**
 * Candidate logo URLs for a coin, best first.
 * 1. CoinGecko image URL from the market feed (when available)
 * 2. CoinCap icon CDN keyed by ticker
 * 3. spothq cryptocurrency-icons CDN keyed by ticker
 * The caller falls back to a monogram chip when every URL fails.
 */
export function coinLogoUrls(coin) {
  const urls = []
  const add = (u) => {
    if (u && !urls.includes(u)) urls.push(u)
  }
  if (coin?.image) add(coin.image)
  const symbol = String(coin?.symbol || '').trim().toLowerCase()
  if (symbol) {
    add(`https://assets.coincap.io/assets/icons/${encodeURIComponent(symbol)}@2x.png`)
    if (/^[a-z0-9]+$/.test(symbol)) {
      add(`https://cdn.jsdelivr.net/gh/spothq/cryptocurrency-icons@master/32/color/${symbol}.png`)
    }
  }
  return urls
}
