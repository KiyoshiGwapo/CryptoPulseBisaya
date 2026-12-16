# TASKS

## Backlog
- [ ] Automated tests for worker parsing (`parseFeed`, `extractImage`, clustering).
- [ ] Decide on image proxy/resizing (TODO ask the user).
- [ ] Optional: set `COINGECKO_API_KEY` secret on the host.

## In progress
- [ ] News pictures + live feed (2026-12-16). Built: pictures on News, Overview newswire and Highlights; `npm run build` passes; `/api/news` checked live from Node (94/100 with image). **To do by the user:** run `npm run dev`, open `/news`, `/highlights` and `/`, and confirm pictures show. Redeploy to Freebuff Sites to publish. Not checked in a browser by the assistant; not deployed.
- [ ] graphify cleanup (2026-12-16). **To do by the user:** open `C:\Jeremiah\Plant 1 Main\Projects\Tony K\central-monitoring` and run `graphify update .` there to regenerate its `graph.html` and confirm the graph looks right; delete `graphify-out\2026-12-16\` and `.graphify_root` check if unwanted. Consider moving the global `GRAPHIFY_OUT` env var into that project only.

- [ ] Reference-site parity (2026-12-16): sector sentiment, high-impact week, watchlist news, news filters and Refresh. `npm run build` passes. **To do by the user:** run `npm run dev` and look at `/`, `/markets`, `/news`; tell me which parts of cryptobai.vercel.app still differ (colours, layout). Not checked in a browser by the assistant.

- [ ] Reference parity round 2 (2026-12-16): see MEMORY. Build passes; `/` and `/news` rendered in headless Chrome by the assistant. **To do by the user:** open the app, try the theme button, `/news?asset=BTC`, the category tabs, and the Calendar filters; list anything still different from cryptobai.vercel.app. Not deployed. Not done on purpose: AI analysis (PIN + free-model keys) and daily GitHub Actions highlights.

- [ ] Deploy to Netlify (user will do it). Config is ready; verified `api.mjs` locally in Node only, not on Netlify. **To do by the user:** deploy, then open `/api/news` on the live URL and check it returns items.

## Done
- [x] docs/ folder and CLAUDE.md created (2026-12-16), not yet confirmed by the user.
