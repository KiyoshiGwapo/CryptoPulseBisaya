# PRD — CryptoPulse Bisaya

## 1. Purpose
A live crypto markets dashboard with news, macro levels, hacks and an economic calendar, in one dark single-page app. Prices stream in real time; headlines come from public RSS feeds and carry story pictures.

## 2. Users
Crypto watchers, mainly Bisaya (Philippines) readers; times show in PHT. TODO (ask the user): confirm target audience and language.

## 3. What is built
| Module | Route | Status |
|--------|-------|--------|
| Overview | `/` | Built, live |
| Markets (top 100 table, heatmap, movers, watchlist, coin drawer) | `/markets` | Built, live |
| Crypto desk | `/crypto` | Built, live |
| Highlights (top stories of the week, grouped by coverage) | `/highlights` | Built, live, with pictures (2026-12-16) |
| AI & Tech desk | `/ai` | Built, live |
| Hacks & Security (DeFiLlama hacks + security news) | `/security` | Built, live |
| News (filters, search, sentiment, pictures) | `/news` | Built, live, with pictures (2026-12-16) |
| Calendar (macro events + BTC halving countdown) | `/calendar` | Built, live |
| Sector sentiment, high-impact week (Overview); Watchlist news (Markets); news filters + Refresh | `/`, `/markets`, `/news` | Built 2026-12-16 |
| Live price stream (Coinbase, then Kraken WebSocket) | all | Built |

Also built 2026-12-16: 8 news categories, Most mentioned, sector bars, Top stories with rule-based market read, asset filter, featured story, light/dark theme.

## 4. Goals still open
- TODO (ask the user): what "finish the system" still includes beyond the items above.
- Automated tests (none exist yet).

## 5. Non-goals
No accounts, no trading, no financial advice. Sentiment tags are a keyword model only.

## 6. Success criteria
Every panel shows live data when upstreams are reachable, and a clearly marked demo/sample state when not. News items show a picture or a neutral fallback tile.

## 7. Inputs
Public APIs only, no keys required: CoinGecko (CoinLore fallback), Alternative.me, Yahoo Finance, RSS feeds, DeFiLlama, Faireconomy/TradingView calendars, mempool.space, Hacker News Algolia, Coinbase/Kraken sockets.

## 8. Open questions
- Optional `COINGECKO_API_KEY` secret for higher CoinGecko limits: TODO (ask the user).
