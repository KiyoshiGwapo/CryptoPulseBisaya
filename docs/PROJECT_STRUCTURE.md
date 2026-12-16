# Project structure
```
CLAUDE.md             rules for AI agents
docs/                 project docs (this folder)
graphify-out/         knowledge graph (graph.html, graph.json, GRAPH_REPORT.md)
index.html            Vite entry
vite.config.js        Vite + dev /api middleware (calls worker handleApi)
site.json, sites.json Freebuff Sites deploy config
netlify.toml, netlify/functions/api.mjs   Netlify deploy config + /api function
worker/index.js       all /api routes, RSS parsing, image extraction, edge cache
public/favicon.svg
screenshots/          reference captures
src/main.jsx          React mount
src/App.jsx           shell, routing, page wiring
src/index.css         Tailwind + theme classes (panel, chip, label)
src/pages/            Overview, Markets, Crypto, Highlights, AiTech, Security, News, Calendar
src/components/       panels and widgets (SectorSentiment, HighImpactWeek, WatchlistNews, NewsWire.jsx holds NewsThumb, NewsPanel.jsx, Heatmap, MarketTable ...)
src/hooks/useMarketData.js   data orchestration
src/lib/              api, realtime, fallback, market, format, colors, logos, router
```
**Example request:** News page -> `useMarketData` -> `fetchExtras()` (`src/lib/api.js`) -> `GET /api/news` -> `handleApi` -> `produceNews()` -> RSS feeds -> JSON with `image` -> `NewsWire` -> `NewsThumb`.
