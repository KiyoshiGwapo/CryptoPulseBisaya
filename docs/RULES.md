# RULES
1. Read `docs/TASKS.md` first, then the doc for the area you touch.
2. Never read or print `.env` files or secrets. Secrets go in Worker secrets, names only in docs.
3. No database exists. Do not add one without asking the user.
4. External data sources are read-only; never POST to them.
5. Temporary files go in the session scratchpad, not the repo.
6. Do not commit or push unless the user asks.
7. graphify: `GRAPHIFY_OUT` is set globally to ANOTHER project (central-monitoring). Always run `GRAPHIFY_OUT="<this repo>\graphify-out" graphify update .` or it overwrites that project's graph.

## Process
Brainstorm, plan, implement, verify (`npm run build`, plus checking `/api/*` live), then update TASKS and MEMORY.

## Style
Dates are absolute `YYYY-MM-DD`. UI is Tailwind with the existing `panel`, `chip`, `label` classes.
