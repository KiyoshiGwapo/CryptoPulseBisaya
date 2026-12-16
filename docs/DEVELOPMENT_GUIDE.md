# Development guide

## Daily routine
| Command | Does |
|---------|------|
| `npm install` | install |
| `npm run dev` | dev server on port 3000, with `/api/*` |
| `npm run build` | build to `dist/` |
| `npm run preview` | serve the build |
| `GRAPHIFY_OUT="<repo>\graphify-out" graphify update .` | refresh the code graph (see RULES 7) |

## Deploy (Netlify)
Connect the repo in Netlify (build `npm run build`, publish `dist`, both set in `netlify.toml`) or run `npx netlify deploy --build --prod`. `/api/*` is served by `netlify/functions/api.mjs`, which calls the same `handleApi()` as the Worker. Optional env var: `COINGECKO_API_KEY`.

## Add a page
Create `src/pages/XPage.jsx`, add the route to `ROUTES` in `src/lib/router.js`, render it in `src/App.jsx`.

## Add a component
Put it in `src/components/`, reuse `PanelHead`/`Tile` from `ui.jsx`.

## Add an endpoint
Add `produceX()` in `worker/index.js` and one line in `handleApi` using `cachedJson(key, ttl, fn, ctx, staleTtl)`. Read it in `fetchExtras()` (`src/lib/api.js`) and store it in `useMarketData.js`.

## Add a news source
Add `{ name, url, category }` to `FEEDS` in `worker/index.js` and its name to `NEWS_PROVIDER`.

## Database / settings
None.

## Tests
None yet (see TASKS). Verify with `npm run build` and by calling `handleApi(new Request('http://x/api/news'))` in Node.

## Troubleshooting
- `vite is not recognized`: run `npm install`.
- No pictures: check `/api/news` items for `image`; a failed image shows the fallback tile.
- CoinGecko 429: the Worker falls back to CoinLore automatically.
