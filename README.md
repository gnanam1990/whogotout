# WhoGotOut?

**The chart says 100×. How many buyers actually got their money back?**

WhoGotOut is a Solana evidence-analytics app for the CoinGecko × Superteam Long Tail hackathon (Analytics, Data & Media). It turns a public token-call claim into a fixed-wallet replay: readers can scrub time, inspect exact wallet accounting, compare entry groups, and share a card that keeps unresolved outcomes in the denominator.

**Public static rehearsal:** <https://gnanam1990.github.io/whogotout/>  
**Repository:** <https://github.com/gnanam1990/whogotout>

The public Pages deployment is intentionally a clearly labelled **synthetic rehearsal**. It proves the product workflow without inventing live wallet evidence. Live provider access is adapter-ready and fails closed when credentials or historical range access are absent.

## Screenshots

| Start | Money Flow Cinema |
|---|---|
| ![Start screen](docs/screenshots/start-screen.png) | ![Money Flow Cinema replay](docs/screenshots/money-flow-cinema.png) |

| Share card | Mobile replay |
|---|---|
| ![Share card](docs/screenshots/share-card.png) | ![Mobile replay](docs/screenshots/mobile-replay.png) |

The design concept (the Exit Tally), tokens, layout rules and before/after screenshots for every screen and Ask answer are in [docs/ui](docs/ui/README.md).

## What is implemented

- Exact integer lamport/token-unit accounting in `packages/core`; serialized decimal strings cross API boundaries.
- Six mutually exclusive wallet states: `closed_profit`, `closed_even`, `closed_loss`, `open_recovered`, `open_outstanding`, and `unresolved`.
- Deterministic first-100 buyer discovery, duplicate removal, half-open `[T, T+1800s)` discovery-window handling, fixed entry groups, and partial-coverage labels.
- Immutable 24-hour and 7-day replay reports with stable wallet membership, revision metadata, method version, correction history, entry-group comparisons, and wallet-level evidence.
- Node API with validation, idempotency keys and payload-conflict detection, rate-limited correction intake, memory/JSON/PostgreSQL stores, security headers, static hosting, and credential-redacting provider adapters.
- React Money Flow Cinema with a shared timeline, price/multiple context chart, playback controls, wallet dot grid, accessible table, cumulative wallet evidence, checkpoint comparison, keyboard-operable controls, and share card.
- Offline fallback for the documented synthetic rehearsal, so the static demo remains inspectable without provider credentials.
- Browser verification including mobile overflow regression checks and automated axe-core WCAG 2 A/AA checks.
- Ask WhoGotOut: OpenUI screens chosen per question, with every number filled in by the host (see below).

## Ask WhoGotOut (OpenUI)

Under the summary, a reader can type a question such as *"Show me who is still stuck"* and get a small screen built for that question. [OpenUI](https://github.com/thesysdev/openui) does the layout. WhoGotOut keeps the facts.

**What OpenUI does here**

1. The question goes to `POST /v1/ask`. Code in `packages/core/src/ask/facts.ts` (the query tools) works out every fact from the immutable report: the summary, wallet states, entry groups, one wallet and the price context.
2. The model sees only **references and yes/no flags**, never counts or amounts. It answers in OpenUI Lang, choosing and ordering at most five components from a fixed library (`Headline`, `PriceContext`, `WalletDots`, `WalletRows`, `WalletReceipt`, `StateChip`, `EntryGroupCompare`, `Note`). **It never writes a sentence:** the title and the note are keys into a phrase table in code (`packages/core/src/ask/phrases.ts`). The question is passed inside `<untrusted>` tags.
3. The server checks the program with OpenUI's `createParser` and a strict validator. It fails closed on unknown components, ids that are not in the facts, actions that were not offered, text that is not a known key, keys that are not true for the facts (for example "nobody is stuck" when wallets are stuck), Query or Mutation statements, deep nesting and size limits. A program that passes is re-printed in a canonical form, so comments or names the model wrote never reach the reader.
4. If the program fails, or the provider is down, the server sends a layout built in code (`replayProgram`) and says so in the UI.
5. The browser renders the program with `@openuidev/react-lang`. **The host fills in every number** from the report, using the existing chart, dot grid, table and evidence components.
6. Answer buttons can do only two things: open a wallet in the evidence panel or go to the 7-day checkpoint. Generated UI never signs, trades, posts or writes.

**Run it**

```powershell
npm run build
npm run start:api           # replay mode (default): no key, no model, code-built layouts streamed
```

Open a report and ask one of the four suggested questions. Each one gives a different screen. The mode label says whether a model was used.

Live mode (optional; it uses a paid model, so turn it on only on purpose):

```powershell
$env:WHOGOTOUT_ASK_MODE = 'live'
$env:THESYS_API_KEY = '<your key>'
$env:MODEL_NAME = '<model id>'
npm run start:api
```

The static Pages demo has no server, so it plays **recorded replay streams** (`apps/web/src/ask/recorded.json`). A test fails if the recordings drift from the API output. To refresh them, run `npm run record:ask`. Any other question gets the same code-built layout in the browser.

| Variable | Purpose |
|---|---|
| `WHOGOTOUT_ASK_MODE` | `replay` (default) or `live` |
| `THESYS_API_KEY`, `MODEL_NAME` | Needed for live mode; with no key it falls back to replay |
| `MODEL_BASE_URL` | OpenAI-compatible endpoint, default `https://api.thesys.dev/v1` |
| `MODEL_TIMEOUT_MS` | Provider timeout, default `20000` |
| `WHOGOTOUT_ASK_PER_MINUTE` | Ask rate limit per client, default `20` |

The OpenUI language package sends install-time telemetry unless `OPENUI_TELEMETRY_DISABLED=1` or `DO_NOT_TRACK=1` is set. CI sets both.

**Limits, said plainly**

- Live mode is tested only against a fake provider in the test suite. It has not been run against a real model in this repository.
- The question is matched to one of six intents by keywords (recovered, stuck, wallet, entry groups, price, overview). Questions it does not recognize, such as "which wallets closed at a loss?", get the overview screen.
- The data is the synthetic rehearsal only. Monid X post data is **not** integrated, because it is a paid source. The call time stays manual and is labelled manual.
- The model never sees numbers and never writes text. Anything that is not a known key is rejected, and the code-built layout is shown instead.
- The rate limit is per connecting address. Behind a proxy, every reader shares one budget.

## Quick start

### Requirements

- Node.js 22.12+ and npm 10.9+
- Python 3.9+ for the offline fixture verifier
- Optional: Docker/PostgreSQL only when using the PostgreSQL store

### Install and verify

```powershell
npm ci
npm run verify:fixture
npm run verify
npx playwright install chromium
npm run test:e2e
```

On macOS/Linux the same commands work in a POSIX shell. `npm run verify` runs ESLint, TypeScript typechecking, all unit/API tests, and production builds.

### Run locally

```powershell
npm run build
npm run start:api
```

Open <http://127.0.0.1:8787/>. The API serves the built web app and seeds the synthetic demo in memory.

For development hot reload, run two terminals:

```powershell
npm run dev:api
npm run dev:web
```

Then open <http://127.0.0.1:5173/>. Vite proxies `/api` to the API server.

### Configuration

Copy `.env.example` to `.env` for local development. The example deliberately contains placeholders only; never commit real credentials.

| Variable | Purpose |
|---|---|
| `PORT` | API port, default `8787` |
| `PUBLIC_WEB_ORIGIN` | Allowed web origin for API responses |
| `WHOGOTOUT_STORE` | `memory`, `json`/`file`, or `postgres` |
| `DATABASE_URL` | PostgreSQL connection string when using the postgres store |
| `COINGECKO_API_KEY` | Analyst-or-higher CoinGecko key for live range scans |
| `COINGECKO_API_BASE` | CoinGecko Onchain API base URL |
| `SOLANA_RPC_URL` | Finalized-transaction Solana RPC endpoint |
| `WHOGOTOUT_DEMO_MODE` | Keep `synthetic` for the documented rehearsal |

## Verification checklist

```powershell
npm run verify:fixture   # independent offline fixture arithmetic
npm run lint             # ESLint
npm run typecheck        # strict TypeScript in all workspaces
npm test                 # 98 unit/API tests
npm run build            # core, API, and web production builds
npm run test:e2e         # 12 Chromium journeys including Ask, WCAG and mobile checks
```

Expected fixture totals:

| Checkpoint | Wallets | Recovered cost | Closed above cost | Unresolved |
|---|---:|---:|---:|---:|
| 24 hours | 100 | 22 | 12 | 10 |
| 7 days | 100 | 32 | 22 | 10 |

## How CoinGecko API is used

WhoGotOut's live-data integration point is the CoinGecko Onchain token-trades-range API:

```text
GET /onchain/networks/solana/tokens/{mint}/trades/range
```

The adapter in `apps/api/src/providers/coingecko.ts`:

- sends the API key only as a server-side `x-cg-pro-api-key` header;
- validates the exact mint and rejects future ranges before network access;
- enforces the documented 30-day maximum range;
- supports opaque cursor pagination inputs;
- preserves `retry-after` context for rate-limited responses;
- redacts credential-shaped material from diagnostics.

The intended production pipeline uses those trades to discover the first observed buyers in `[T, T+1800s)`, retain provider provenance, select pool context, and display required CoinGecko attribution wherever live market data appears. In this credentialless public build, non-demo mints return an explicit blocked coverage state instead of fabricated outcomes. The synthetic rehearsal is labelled as such and does not claim CoinGecko market coverage.

## How Solana is used

Solana is the read-only evidence layer. The RPC adapter in `apps/api/src/providers/solana.ts` requests finalized `jsonParsed` transactions by signature with version-0 transaction support. The technical pipeline is designed to use finalized slot/transaction ordering, token-balance deltas, fees, and account ownership to validate owner-level buys and sales.

The accounting engine never infers a sale from an unexplained disposal, never treats zero inventory as recovery, and marks missing ownership/balance evidence unresolved. Amounts remain exact integers internally; display rounding happens only after classification.

## API overview

| Endpoint | Behavior |
|---|---|
| `POST /v1/cases` | Validates mint/time/source URL, creates or returns an idempotent case, accepts `Idempotency-Key` |
| `GET /v1/cases/{caseId}` | Returns case status, coverage notes, manual/verified provenance, and report links |
| `GET /v1/reports/{reportId}` | Serves an immutable replay report |
| `GET /v1/reports/{reportId}/wallets/{owner}` | Serves exact cumulative evidence for one wallet |
| `POST /v1/reports/{reportId}/corrections` | Accepts rate-limited correction notices without mutating the published revision |

Errors use a stable JSON shape. Unsafe source URLs, private network targets, malformed mints, future timestamps, oversized bodies, and credential-bearing URLs are rejected.

## Repository layout

```text
packages/core/       exact accounting, discovery, replay snapshots, security validators, Ask facts/validator
apps/api/            Node API, stores, migrations, provider adapters, static server
apps/web/            React Money Flow Cinema and share experience
tests/e2e/           Playwright browser verification
docs/screenshots/    README product evidence
scripts/             deterministic fixture generation utility
.github/workflows/   CI verification and GitHub Pages deployment
```

## Integrity boundaries

- Wallets are not people; the UI and share card repeat this denominator limitation.
- Unresolved wallets remain unresolved and are never converted into inferred losses.
- Manual timestamps are labelled manual; they are never upgraded to verified provenance.
- Correction intake does not rewrite history. A correction requires a new report revision/sample version.
- No private keys, transaction signing, trading, or wallet authority exists in this repository.
- Without live provider credentials and independently reconciled coverage, live outcomes are blocked rather than fabricated.

## Source documents

- [Product requirements](PRD.md)
- [Technical design](TECHNICAL-DESIGN.md)
- [Test-driven development plan](TDD.md)
- [Demo rulebook](DEMO-RULEBOOK.md)
- [Hackathon checklist](HACKATHON.md)
- [Original concept](CONCEPT.md)
