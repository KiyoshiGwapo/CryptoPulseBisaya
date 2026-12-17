# Graph Report - CryptoPulseBisaya  (2026-12-17)

## Corpus Check
- 79 files · ~51,276 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 5 file(s) not represented in the graph (top: .css 3, (none) 1, .toml 1)

## Summary
- 527 nodes · 1481 edges · 20 communities (16 shown, 4 thin omitted)
- Extraction: 95% EXTRACTED · 5% INFERRED · 0% AMBIGUOUS · INFERRED: 67 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `7aae7602`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- format.js
- index.js
- api.js
- OverviewPage.jsx
- package.json
- App.jsx
- PRD — CryptoPulse Bisaya
- Development guide
- README.md
- charts.jsx
- DESIGN
- CLAUDE.md — CryptoPulse Bisaya
- TradingSystemPage.jsx
- RULES
- createLiveDesk
- DATABASE_SETUP.md
- SECURITY.md
- QuantLab.jsx
- UI Spec: "QUANT // TRADING SYSTEM" dashboard (recreate from screen recording)

## God Nodes (most connected - your core abstractions)
1. `react` - 29 edges
2. `Panel()` - 23 edges
3. `PanelHead()` - 23 edges
4. `TradingSystemPage()` - 23 edges
5. `LiveChip()` - 22 edges
6. `handleApi()` - 22 edges
7. `lucide-react` - 20 edges
8. `Flash()` - 20 edges
9. `Link()` - 18 edges
10. `PageHead()` - 18 edges

## Surprising Connections (you probably didn't know these)
- `Deploy (Netlify)` --references--> `handleApi()`  [INFERRED]
  docs/DEVELOPMENT_GUIDE.md → worker/index.js
- `News pipeline` --references--> `NewsThumb()`  [INFERRED]
  docs/ARCHITECTURE.md → src/components/NewsWire.jsx
- `Decisions` --references--> `NewsThumb()`  [INFERRED]
  docs/MEMORY.md → src/components/NewsWire.jsx
- `Project structure` --references--> `NewsThumb()`  [INFERRED]
  docs/PROJECT_STRUCTURE.md → src/components/NewsWire.jsx
- `Project structure` --references--> `NewsWire()`  [INFERRED]
  docs/PROJECT_STRUCTURE.md → src/components/NewsWire.jsx

## Import Cycles
- None detected.

## Communities (20 total, 4 thin omitted)

### Community 0 - "format.js"
Cohesion: 0.12
Nodes (37): Add a component, CoinDrawer(), Stat(), CrowdPanel(), cellBackground(), Heatmap(), spanFor(), MacroPanel() (+29 more)

### Community 1 - "index.js"
Cohesion: 0.07
Nodes (60): API endpoints (worker/index.js), ARCHITECTURE — CryptoPulse Bisaya, Decisions still open, Frontend layers, News pipeline, Overview, Security, Time (+52 more)

### Community 2 - "api.js"
Cohesion: 0.08
Nodes (37): Project structure, Sentiment(), EMPTY_EXTRAS, mergeTicks(), useMarketData(), buildFallbackData(), DIRECT_URLS, downsample() (+29 more)

### Community 3 - "OverviewPage.jsx"
Cohesion: 0.09
Nodes (61): lucide-react, react, Countdown(), unit(), fmtHackAmount(), HacksTable(), Hero(), streamLabel() (+53 more)

### Community 4 - "package.json"
Cohesion: 0.10
Nodes (23): dependencies, lucide-react@^0.468.0, react@^19.0.0, react-dom@^19.0.0, devDependencies, tailwindcss@^4.0.0, @tailwindcss/vite@^4.0.0, vite@^6.0.0 (+15 more)

### Community 5 - "App.jsx"
Cohesion: 0.13
Nodes (23): App(), DEFAULT_WATCHLIST, readWatchlist(), RedirectToLogin(), Shell(), Footer(), Header(), onNavClick() (+15 more)

### Community 6 - "PRD — CryptoPulse Bisaya"
Cohesion: 0.20
Nodes (9): 1. Purpose, 2. Users, 3. What is built, 4. Goals still open, 5. Non-goals, 6. Success criteria, 7. Inputs, 8. Open questions (+1 more)

### Community 7 - "Development guide"
Cohesion: 0.20
Nodes (9): Add a news source, Add a page, Add an endpoint, Daily routine, Database / settings, Deploy (Netlify), Development guide, Tests (+1 more)

### Community 9 - "charts.jsx"
Cohesion: 0.16
Nodes (28): Context, Glossary, MEMORY, Session log (newest first), Done, In progress, TASKS, clamp() (+20 more)

### Community 10 - "DESIGN"
Cohesion: 0.29
Nodes (6): App conventions, Conventions, DESIGN, News UX, States, Theme

### Community 11 - "CLAUDE.md — CryptoPulse Bisaya"
Cohesion: 0.40
Nodes (4): CLAUDE.md — CryptoPulse Bisaya, Commands, Layout, Stack

### Community 12 - "TradingSystemPage.jsx"
Cohesion: 0.08
Nodes (60): Flash(), useFlash(), BasisCard(), BasisChart(), bps(), coins(), countdown(), dp() (+52 more)

### Community 13 - "RULES"
Cohesion: 0.50
Nodes (3): Process, RULES, Style

### Community 14 - "createLiveDesk"
Cohesion: 0.08
Nodes (36): useLiveMarket(), clamp(), createLiveDesk(), addEvent(), correlation(), flow(), onFeedState(), onTrade() (+28 more)

### Community 17 - "QuantLab.jsx"
Cohesion: 0.23
Nodes (27): AcCard(), AsCard(), Bars(), BayesCard(), Check(), FeedPill(), fix(), GarchCard() (+19 more)

### Community 18 - "UI Spec: "QUANT // TRADING SYSTEM" dashboard (recreate from screen recording)"
Cohesion: 0.33
Nodes (5): Animations to implement, Build notes, Global look, Layout (top to bottom, single full-screen page, no scrolling), UI Spec: "QUANT // TRADING SYSTEM" dashboard (recreate from screen recording)

## Knowledge Gaps
- **4 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `react` connect `OverviewPage.jsx` to `format.js`, `api.js`, `package.json`, `App.jsx`, `charts.jsx`, `TradingSystemPage.jsx`, `createLiveDesk`?**
  _High betweenness centrality (0.300) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `PanelHead()` (e.g. with `App conventions` and `Add a component`) actually correct?**
  _`PanelHead()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `format.js` be split into smaller, more focused modules?**
  _Cohesion score 0.12089447938504543 - nodes in this community are weakly interconnected._
- **Why does `handleApi()` connect `index.js` to `api.js`, `package.json`, `Development guide`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **Should `index.js` be split into smaller, more focused modules?**
  _Cohesion score 0.06912442396313365 - nodes in this community are weakly interconnected._
- **Why does `Project structure` connect `api.js` to `index.js`, `OverviewPage.jsx`?**
  _High betweenness centrality (0.081) - this node is a cross-community bridge._
- **Should `api.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08244680851063829 - nodes in this community are weakly interconnected._