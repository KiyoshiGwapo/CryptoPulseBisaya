# CLAUDE.md — CryptoPulse Bisaya

Read `docs/RULES.md` and `docs/TASKS.md` first; the rest of `docs/` as needed. Update TASKS and MEMORY at the end of every change. Never read `.env` files. Do not commit unless asked.

## Stack
React 19 + Vite 6 + Tailwind 4 (frontend); one Cloudflare Worker (`worker/index.js`) for `/api/*`; no database. Hosted on Freebuff Sites.

## Commands
| Command | Does |
|---------|------|
| `npm run dev` | dev server, port 3000 |
| `npm run build` | build to `dist/` |
| `GRAPHIFY_OUT="<repo>\graphify-out" graphify update .` | refresh `graphify-out/` (the global `GRAPHIFY_OUT` env var points at another project; always override it) |

## Layout
See `docs/PROJECT_STRUCTURE.md`. Knowledge graph: `graphify-out/GRAPH_REPORT.md`.
