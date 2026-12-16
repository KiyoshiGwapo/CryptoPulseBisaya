# MEMORY

## Context
Dashboard built in earlier sessions (commits `081af1f` to `693bca3`): markets, live streaming, macro/news feeds, seven desks, real coin logos.

## Decisions
- 2026-12-16: **News must be live and have pictures** (user request). Images come from the RSS media tags, else the article `og:image`; fallback tile when absent. Files: `worker/index.js` (`extractImage`, `fetchOgImage`, `addMissingImages`), `NewsWire.jsx` (`NewsThumb`), `NewsPanel.jsx`, `HighlightsPage.jsx`.
- 2026-12-16: **docs/ folder created** with project-docs-keeper; `CLAUDE.md` added.

- 2026-12-16: **Match the cryptobai.vercel.app layout** (user request). Its HTML is client-rendered, so only headings and routes were readable (no colours or item layout). Added the panels it lists that we lacked: news sentiment by sector (`SectorSentiment.jsx`), high-impact this week (`HighImpactWeek.jsx`), watchlist news on Markets (`WatchlistNews.jsx`), News page filters High impact / All assets / All sources plus Refresh.

- 2026-12-16: **Reference parity, round 2** (user: "make it, features also include the others"). Read the reference site's own JS (static site: `site.js`, `widgets.js`, `ai-news.js`). Added: 8 news categories (crypto, markets, macro, banking, tech/AI, security, world) with CNBC, MarketWatch, Federal Reserve, BBC Business/World, Finextra feeds; `assets` and `impact` fields on each story; stacked long/neutral/short sector bars; Most mentioned panel linking to `/news?asset=X`; Top stories panel with a rule-based BULLISH/BEARISH/NEUTRAL read; News page category tabs, asset filter, featured story, mood bar; 3 countdowns + halving on Overview; light/dark theme toggle (`data-theme`, CSS invert). **Not copied:** the reference's PIN-protected AI analysis (needs free-model API access and a PIN) and its GitHub-Actions daily highlights file; ours are computed live from the feeds. Checked with headless Chrome screenshots of `/` and `/news`.

- 2026-12-16: **Hosting: Netlify, deployed by the user** (user: "i will deploy, i will netlify"; replaces the short Vercel idea). Added `netlify.toml` and `netlify/functions/api.mjs` (wraps `handleApi()`, path `/api/*`, CDN cache via `netlify-cdn-cache-control`). A Vercel attempt was started and stopped before anything was confirmed uploaded; its files were removed. The Freebuff `site.json`/`sites.json` are kept.

## Glossary
- PHT: Philippine Time. Desk: a topic page. Wire: list of headlines.

## Session log (newest first)
- 2026-12-16: Added pictures to news (live check: 94 of 100 items had an image; Verge, Decrypt, Cointelegraph, Hacker News from feeds; TechCrunch, BleepingComputer, SecurityWeek via og:image). Created docs and graphify graph. **Incident:** `graphify update .` wrote into `C:\Jeremiah\Plant 1 Main\Projects\Tony K\central-monitoring\graphify-out` because the env var `GRAPHIFY_OUT` points there. Its `graph.json`, `GRAPH_REPORT.md`, `cost.json`, `manifest.json`, `.graphify_labels.json` were restored from graphify's own backup (27 Oct 2026 versions). Not restorable: its `graph.html` (now this project's), and `cache/`, plus a new `2026-12-16/` backup folder left there. `.graphify_root` was reset to that project's folder by guess. Graph for this repo rebuilt cleanly in `graphify-out/`.
