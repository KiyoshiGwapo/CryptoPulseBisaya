# SECURITY
- No accounts, passwords, sessions or cookies. No database.
- Secrets: only the optional `COINGECKO_API_KEY` (Worker secret, never in the repo).
- The Worker only does GET requests to fixed upstream URLs; no user input is forwarded to them. `og:image` URLs come from feed article links, are only fetched as HTML, and the result must start with `http(s)://`.
- Feed text is stripped of tags before display; React escapes it. Links open with `rel="noopener noreferrer"`.
- Images are hotlinked from publishers (privacy note: the reader's browser contacts those hosts).
- Nothing is logged.
