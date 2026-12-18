# WhoGotOut UI: "The Exit Tally"

One idea runs through every page: **a count of who got out**. The signature detail is the
Exit Tally, one cell per observed wallet, grouped by state, with a magenta **cost line** after
the last wallet that recovered its outlay. It appears in the report hero, on the share card and
in the Ask headline answer. The start screen shows the same 100 cells, empty.

## Palette (60 / 30 / 10)

| Role | Token | Light | Dark |
|---|---|---|---|
| 60% main | `--bg` / `--surface` | lavender-milk paper | deep aubergine |
| 30% second | `--hero-bg`, text | aubergine ink | lavender paper |
| 10% accent | `--accent` | exit magenta: primary button, focus ring, logo, cost line, playhead | same |

Wallet states have their own colours (`--state-*`) and always carry a two-letter code and a word,
so colour is never the only signal. All colours live in `apps/web/src/tokens.css`; a test
(`apps/web/tests/tokens.test.ts`) checks WCAG AA contrast for light and dark and keeps raw hex
out of `styles.css`. Type is Inter (one family) plus JetBrains Mono for wallet ids and times.

## Layout

- **Report:** verdict hero (answer first) → synthetic notice → 4 equal stat cards → price chart
  and replay controls (8 cols) beside the 100-cell wallet grid (4 cols) → Ask panel (full width)
  → accounting table (8 cols) beside the sticky wallet receipt (4 cols).
- **Phone (375 px):** the same order, stacked; stat cards two by two; tables scroll inside their
  own box; the page never scrolls sideways.
- **States:** layout-shaped skeletons (report and Ask), an error card with Retry for a missing
  report, an Ask error with Retry, a Replay / Live mode badge, and the offline code-built
  fallback labelled as such.

## Screenshots

`before/` is `main` at 752af59; `after/` is this branch. Both were taken with
`node scripts/ui-shots.mjs docs/ui/<dir>` against the local API serving the web build in replay
mode with no keys (synthetic fixture only, no personal data). Sizes: 375×812 and 1280×800.
Panel shots (`ask-*`) show the Ask panel for each demo question, the offline fallback and the
error state.
