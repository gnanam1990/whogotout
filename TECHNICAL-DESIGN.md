# WhoGotOut? · Technical design

## Architecture

Proposed stack: TypeScript, React, a Node HTTP API, PostgreSQL and a background worker. Use PostgreSQL for jobs and immutable checkpoints initially. An object store can retain permitted evidence snapshots. The browser receives redacted views and never receives provider credentials.

~~~mermaid
flowchart TD
  Reader[Reader supplies claim] --> API[Validate source, time and mint]
  API --> Queue[Persist case and enqueue work]
  Queue --> CG[CoinGecko token trades and pool history]
  CG --> Sample[Order buyers and freeze membership]
  Sample --> RPC[Solana finalized receipts and account history]
  RPC --> Ledger[Normalize owner cash flows]
  Ledger --> Classify[Compute wallet outcomes at cutoff]
  Classify --> Gate{Discovery complete?}
  Gate -->|Yes| Report[Versioned replay and evidence]
  Gate -->|No| Partial[Partial view with coverage warning]
  Report --> Next[Recheck at seven days]
  Next --> RPC
~~~

## Data acquisition

| Source | Required data | Decision |
|---|---|---|
| [CoinGecko token trades by range](https://docs.coingecko.com/reference/token-trades-contract-address-range) | Event time, transaction hash, pool, side, amounts, token addresses and cursor | Discover trades for the mint across indexed pools. Retain source IDs for provenance. |
| [Top pools](https://docs.coingecko.com/reference/top-pools-contract-address) and [OHLCV](https://docs.coingecko.com/reference/pool-ohlcv-contract-address) | Pool identity, quote, candle boundaries, high and volume | Select and name a pool active during the event. Show candle precision and gaps. Avoid projecting today's pool ranking into the past. |
| [Pool trades](https://docs.coingecko.com/reference/pool-trades-contract-address-range) | Trades near the advertised peak | Check whether a claimed high has a corresponding print and show its size. |
| [Solana transaction](https://solana.com/docs/rpc/http/gettransaction), [block](https://solana.com/docs/rpc/http/getblock) and [history](https://solana.com/docs/rpc/http/getsignaturesforaddress) | Finality, block position, owner, balances, fees and instructions | Establish ordering, validate swaps and reconstruct holdings across all relevant token accounts. |

Call `GET /onchain/networks/solana/tokens/{mint}/trades/range` with inclusive `from` and `to` in UTC. The endpoint requires Analyst or higher and a maximum 30-day span per request. Use an opaque cursor until `meta.next_cursor` is null. Partition large scans, deduplicate overlapping boundaries and never query a future end time. Persist each page and next cursor in one transaction. A repeated cursor or missing page blocks complete status.

The discovery window is **[T, T+1800s)**. Enforce that half-open interval locally even when upstream bounds are inclusive. Use finalized slot and transaction index for ordering. Sort distinct owners within a transaction by address for deterministic display and flag ties across the cutoff. If block timestamps lack the precision needed to place a trade relative to the post, flag the boundary and suppress definitive ordering. Resolve actual owners through wallet balance changes. Route programs, pools and intermediary accounts are ineligible.

Compare token history against independent archival coverage of the relevant pools and accounts. State the venues covered. If ownership, ordering or a missing venue could change membership, mark discovery partial. “Complete” is scoped to documented sources. A successful HTTP response alone cannot establish complete market coverage.

## Accounting contract

1. Use raw integer token units and lamports. Serialize amounts as decimal strings to clients. One SOL equals 1,000,000,000 lamports. Display rounding happens after classification.
2. Establish pre-entry inventory across owner token accounts. Reconcile wrapped SOL, native SOL, account creation and refunds. Remove rent movements from trading cash. Include attributable fees and tips only once, excluding fees paid by someone else.
3. Keep individual provider legs. Collapse a supported multi-hop route into one net owner event per signature and mint. Separate independent actions only with sufficient instruction evidence. A transaction with an execution error cannot create a token purchase. Report known failed-attempt costs separately.
4. Verify that a positive net token change has a corresponding purchase. Transfers, mints and airdrops do not create purchases. An unexplained disposal never becomes a sale. Missing opening balance, prior inventory, unsupported quote currencies, missing receipts or attribution gaps produce an unresolved reason.
5. At a checkpoint include events from the first qualifying buy up to and including the cutoff. Recompute all attributable rebuys and sales. The sample is fixed even when a wallet reopens a position.

Let **B** be cumulative buy payments plus attributable buy costs, **S** cumulative proceeds minus sale costs, and **Q** remaining token units. All quantities below use exact integers. Apply the first matching row.

| Condition | State |
|---|---|
| Evidence gap, B ≤ 0, Q < 0 or reconciliation failure | unresolved |
| Q = 0 and S > B | closed_profit |
| Q = 0 and S = B | closed_even |
| Q = 0 and S < B | closed_loss |
| Q > 0 and S ≥ B | open_recovered |
| Q > 0 and S < B | open_outstanding |

Recovered count = closed_profit + closed_even + open_recovered. Net profit for fully closed positions = S − B. Count a verified 100× recovery only when S ≥ 100 × B. Never include the unsold market value in S. Open positions may recover cost and later fall below it after another buy. Record first recovery time separately from current status.

Group by first buy delay in seconds using [0,30), [30,300), [300,1800). A zero denominator displays “No observed buyers”. Every entered wallet has exactly one state. Before the final entry, totals sum to entered wallets. After discovery closes they sum to the frozen group size.

## Storage and consistency

| Record | Unique key | Important fields |
|---|---|---|
| cases | case_id | source reference, mint, UTC time, verification type, method version, discovery status |
| source_pages | case_id, provider, window, cursor hash | response digest, capture time, next cursor, completeness |
| members | sample_id, owner | first signature, slot, transaction index, rank, opening inventory status |
| receipts | network, signature | finality, slot, metadata digest, decoder version |
| flows | sample_id, owner, signature, mint, action index | signed units, gross lamports, fee, tip, evidence reference, reason |
| reports | case_id, sample_id, cutoff, revision | immutable counts, coverage, method, source digest, prior revision |
| outcomes | report_id, owner | B, S, Q, state, evidence links, unresolved reason |
| jobs | case_id, stage, cutoff, revision | lease expiry, attempt, retry time, last error |

Persist a case and its first job atomically. Workers use leased jobs and unique keys. Retry transient provider errors with jitter and respect Retry-After. Expired leases are reclaimable. Permanent access errors return a labelled coverage failure. Use a transaction to publish wallet rows, counts and report digest together. Keep the previous version available on failure.

Recheck evidence at 24 hours and seven days. Until a cutoff is reached, show the actual latest observation time and a pending label. New evidence generates an immutable revision with a reason. A changed member list requires a new sample version and recomputed checkpoints. Never silently mix sample versions.

## HTTP interface

| Request | Response |
|---|---|
| POST /v1/cases | Accept source URL or mint plus time. Return 202 with case ID and status path. Honor an idempotency key scoped to caller and payload. |
| GET /v1/cases/{id} | Verification state, coverage, latest report links and pending checkpoints. |
| GET /v1/reports/{id} | Immutable sample summary, entry groups, timeline deltas and source labels. |
| GET /v1/reports/{id}/wallets/{owner} | Wallet accounting, reasons and explorer receipts as of the report cutoff. |
| POST /v1/reports/{id}/corrections | Accept a rate-limited evidence reference for review. Keep prior reports stable. |

Reject invalid mints and future source times with 422. Return 409 for reuse of a request key with a different payload. Restrict URL resolution to supported public platforms, check redirects and block private network destinations. Treat post text as untrusted data. Store permitted metadata and hashes, redact credentials from logs and avoid retaining personal watchlists by default.

## Operational checks

Track page lag, repeated cursors, the share of unsupported routes, RPC gaps, worker retries, report publication latency and differences between independent recomputations. The read-only report page can continue serving the last verified version during outages. Attribute CoinGecko visibly and review provider permissions before redistributing raw records.
