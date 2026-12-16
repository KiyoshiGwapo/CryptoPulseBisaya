# Graph Report - CryptoPulseBisaya  (2026-12-16)

## Corpus Check
- 61 files · ~26,090 words
- Verdict: corpus is large enough that graph structure adds value.
- Unclassified: 2 file(s) not represented in the graph (top: (none) 1, .css 1)

## Summary
- 335 nodes · 933 edges · 17 communities (14 shown, 3 thin omitted)
- Extraction: 97% EXTRACTED · 3% INFERRED · 0% AMBIGUOUS · INFERRED: 31 edges (avg confidence: 0.92)
- Token cost: 0 input · 0 output

## Graph Freshness
- Built from commit: `693bca39`
- Run `git rev-parse HEAD` and compare to check if the graph is stale.
- Run `graphify update .` after code changes (no API cost).

## Community Hubs (Navigation)
- format.js
- index.js
- api.js
- App.jsx
- package.json
- OverviewPage.jsx
- PRD — CryptoPulse Bisaya
- Development guide
- README.md
- ARCHITECTURE — CryptoPulse Bisaya
- DESIGN
- CLAUDE.md — CryptoPulse Bisaya
- CalendarPage.jsx
- RULES
- Header.jsx
- DATABASE_SETUP.md
- SECURITY.md

## God Nodes (most connected - your core abstractions)
1. `PanelHead()` - 23 edges
2. `LiveChip()` - 22 edges
3. `react` - 21 edges
4. `lucide-react` - 18 edges
5. `Link()` - 18 edges
6. `PageHead()` - 18 edges
7. `Pct()` - 18 edges
8. `handleApi()` - 18 edges
9. `CoinChip()` - 17 edges
10. `OverviewPage()` - 17 edges

## Surprising Connections (you probably didn't know these)
- `Overview` --references--> `handleApi()`  [INFERRED]
  docs/ARCHITECTURE.md → worker/index.js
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

## Communities (17 total, 3 thin omitted)

### Community 0 - "format.js"
Cohesion: 0.12
Nodes (37): Add a component, CoinDrawer(), Stat(), CrowdPanel(), cellBackground(), Heatmap(), spanFor(), MacroPanel() (+29 more)

### Community 1 - "index.js"
Cohesion: 0.08
Nodes (54): News pipeline, Decisions, Backlog, Done, In progress, TASKS, apiRoutes(), addMissingImages() (+46 more)

### Community 2 - "api.js"
Cohesion: 0.08
Nodes (37): Project structure, Sentiment(), EMPTY_EXTRAS, mergeTicks(), useMarketData(), buildFallbackData(), DIRECT_URLS, downsample() (+29 more)

### Community 3 - "App.jsx"
Cohesion: 0.17
Nodes (29): lucide-react, react, App(), DEFAULT_WATCHLIST, readWatchlist(), Footer(), fmtHackAmount(), HacksTable() (+21 more)

### Community 4 - "package.json"
Cohesion: 0.11
Nodes (22): dependencies, lucide-react@^0.468.0, react@^19.0.0, react-dom@^19.0.0, devDependencies, tailwindcss@^4.0.0, @tailwindcss/vite@^4.0.0, vite@^6.0.0 (+14 more)

### Community 5 - "OverviewPage.jsx"
Cohesion: 0.17
Nodes (24): HighImpactWeek(), Link(), ago(), NewsPanel(), SENTIMENT, CATEGORY, LiveChip(), LABEL (+16 more)

### Community 6 - "PRD — CryptoPulse Bisaya"
Cohesion: 0.20
Nodes (9): 1. Purpose, 2. Users, 3. What is built, 4. Goals still open, 5. Non-goals, 6. Success criteria, 7. Inputs, 8. Open questions (+1 more)

### Community 7 - "Development guide"
Cohesion: 0.22
Nodes (8): Add a news source, Add a page, Add an endpoint, Daily routine, Database / settings, Development guide, Tests, Troubleshooting

### Community 9 - "ARCHITECTURE — CryptoPulse Bisaya"
Cohesion: 0.14
Nodes (11): API endpoints (worker/index.js), ARCHITECTURE — CryptoPulse Bisaya, Decisions still open, Frontend layers, Overview, Security, Time, Context (+3 more)

### Community 10 - "DESIGN"
Cohesion: 0.29
Nodes (6): App conventions, Conventions, DESIGN, News UX, States, Theme

### Community 11 - "CLAUDE.md — CryptoPulse Bisaya"
Cohesion: 0.40
Nodes (4): CLAUDE.md — CryptoPulse Bisaya, Commands, Layout, Stack

### Community 12 - "CalendarPage.jsx"
Cohesion: 0.27
Nodes (12): Countdown(), unit(), fmtPhtDate(), fmtPhtDay(), fmtPhtTime(), phtDayKeyOf(), CalendarPage(), EventCard() (+4 more)

### Community 13 - "RULES"
Cohesion: 0.50
Nodes (3): Process, RULES, Style

### Community 14 - "Header.jsx"
Cohesion: 0.30
Nodes (10): Header(), onNavClick(), StatusPill(), ThemeButton(), useClock(), Hero(), streamLabel(), useNow() (+2 more)

## Knowledge Gaps
- **3 thin communities (<3 nodes) omitted from report** — run `graphify query` to explore isolated nodes.

## Suggested Questions
_Questions this graph is uniquely positioned to answer:_

- **Why does `Project structure` connect `api.js` to `index.js`, `App.jsx`?**
  _High betweenness centrality (0.144) - this node is a cross-community bridge._
- **Are the 2 inferred relationships involving `PanelHead()` (e.g. with `App conventions` and `Add a component`) actually correct?**
  _`PanelHead()` has 2 INFERRED edges - model-reasoned connections that need verification._
- **Should `format.js` be split into smaller, more focused modules?**
  _Cohesion score 0.12089447938504543 - nodes in this community are weakly interconnected._
- **Why does `NewsThumb()` connect `App.jsx` to `index.js`, `api.js`, `OverviewPage.jsx`?**
  _High betweenness centrality (0.133) - this node is a cross-community bridge._
- **Should `index.js` be split into smaller, more focused modules?**
  _Cohesion score 0.07832080200501253 - nodes in this community are weakly interconnected._
- **Why does `react` connect `App.jsx` to `format.js`, `api.js`, `package.json`, `OverviewPage.jsx`, `CalendarPage.jsx`, `Header.jsx`?**
  _High betweenness centrality (0.117) - this node is a cross-community bridge._
- **Should `api.js` be split into smaller, more focused modules?**
  _Cohesion score 0.08244680851063829 - nodes in this community are weakly interconnected._