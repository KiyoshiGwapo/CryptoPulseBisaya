# ARCHITECTURE — CryptoPulse Bisaya

## Overview
```
Browser (React SPA)  ->  /api/*  ->  Worker (worker/index.js, edge cache)  ->  public APIs / RSS
        |                                                                       
        +-> WebSocket straight to Coinbase / Kraken for live prices
```
Production: Freebuff Sites (Cloudflare Workers) serves `dist/` and `/api/*`. Dev/preview: a Vite plugin (`vite.config.js`) calls the same `handleApi()` so dev matches production.

| Part | Technology | Port |
|------|-----------|------|
| Frontend | React 19, Vite 6, Tailwind 4, lucide-react | 3000 |
| API | One Worker module, no database | same origin |
| Hosting | Freebuff Sites (`site.json`, `sites.json`) | — |

## Frontend layers
- `src/App.jsx` shell + router (`src/lib/router.js`, pushState, 8 routes).
- `src/pages/*` one file per route; `src/components/*` panels.
- `src/hooks/useMarketData.js` merges REST (`src/lib/api.js`), the stream (`src/lib/realtime.js`) and sample fallbacks (`src/lib/fallback.js`, `src/lib/market.js`).

## API endpoints (worker/index.js)
| Route | Source | Edge cache |
|-------|--------|-----------|
| `/api/markets` | CoinGecko, CoinLore fallback | 45 s |
| `/api/global` | CoinGecko, CoinLore fallback | 60 s |
| `/api/fng` | Alternative.me | 600 s |
| `/api/macro` | Yahoo Finance | 45 s |
| `/api/news` | 13 RSS feeds in 8 categories (adds `assets`, `impact`) + article `og:image` for feeds with no picture | 120 s |
| `/api/highlights` | same feeds, 7-day clusters ranked by outlet count | 120 s |
| `/api/hacks` | DeFiLlama | 600 s |
| `/api/futures/mexc` | MEXC contract REST: contract size + next funding time for BTC/ETH/SOL/XRP (browser can't call it: no CORS) | 30 s |
| `/api/calendar` | Faireconomy, TradingView fallback, mempool.space (halving) | 300 s |
| `/api/hn` | Hacker News Algolia | 180 s |

## News pipeline
`collectNews()` fetches the feeds in parallel, parses RSS/Atom, takes the picture from `media:content`, `media:thumbnail`, `enclosure` or the first `<img>`, de-duplicates titles, sorts newest first, then `addMissingImages()` reads `og:image` from the article page for up to 30 new pages per request (misses are cached) with no picture (cached in memory, 4.5 s timeout). The UI uses `NewsThumb` (`src/components/NewsWire.jsx`), which shows a gradient initial tile if the image is missing or fails.

## Security
Public read-only data, no secrets in the repo. See SECURITY.md.

## Time
Timestamps are UTC milliseconds; display uses PHT (`src/lib/format.js`).

## Decisions still open
- Image proxying/resizing (images hotlink from publishers).
