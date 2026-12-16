# DESIGN

## App conventions
Eight desks reachable from the header. Each page starts with `PageHead` (badge, title, live status). Panels use `PanelHead`.

## Conventions
Dark "void" background, accent `glow` (green), `rose` for bearish, `indigo` for crypto tags. Fonts: display + mono for numbers. Classes `panel`, `chip`, `label`, `live-dot` live in `src/index.css`.

## News UX
- Each headline has a 132x88 thumbnail left of the text; Highlights cards use a wide banner on top.
- Missing or blocked image: gradient tile with the source's first letter.
- Images load lazily, `referrerPolicy="no-referrer"` so publishers do not block hotlinks.
- Sentiment badge: LONG / SHORT / NEUTRAL from keywords, labelled as not advice.

## Theme
Dark by default. The header sun/moon button sets `data-theme="light"` on `<html>` (saved in `localStorage` key `cpb:theme`). Light mode inverts the dark UI with a CSS filter and flips images back; it is approximate, not a hand-tuned palette.

## States
Live chip shows "Live RSS" or "Demo feed". Empty list shows a plain sentence.
