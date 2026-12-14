# WhoGotOut? · Test-driven development plan

Write each test against the public behavior first. Confirm it fails for the intended reason, implement the smallest complete behavior, rerun the relevant suite, then refactor. The following 34 cases are requirements for the future app. The included Python checker exercises the sample ledger only.

## 1. Claim and buyer discovery

| Test | PRD | Setup and action | Expected result |
|---|---|---|---|
| T01 | P01 | Paste a source with a verified time and one exact mint. | Persist the original URL, UTC time and mint. |
| T02 | P01 | Two tokens share the same ticker. | Require exact mint confirmation before indexing. |
| T03 | P01 | Post unavailable, user enters mint and UTC time. | All screens and share previews say manual timestamp. |
| T04 | P01 | Reported high occurs before publication. | Timeline shows the high before the post and excludes it from post-call gain. |
| T05 | P02 | Supply 103 distinct buyers and ten repeated buys. | The earliest 100 owners remain, each once. Rebuys still affect cost. |
| T06 | P02 | Only nine buyers, two unresolved. | Denominator stays nine. Both unknowns remain visible. |
| T07 | P07 | First buys at 0, 29, 30, 299, 300, 1799 and 1800 seconds with known ordering. | Each group contains two wallets. The last trade falls outside discovery. |
| T08 | P03 | First post boundary cannot be ordered, or the last place is ambiguous. | Withhold definitive first-100 wording and disclose the boundary. |
| T09 | P03 | Missing page or repeated provider cursor. | Stop the scan safely. Partial coverage appears on the report card. |
| T10 | P02 | Adjacent inclusive provider windows return the same trade. | Preserve a single economic event and the same sample rank. |

## 2. Wallet accounting

| Test | PRD | Setup and action | Expected result |
|---|---|---|---|
| T11 | P04 | Spend 1 SOL and fully exit for 1.25 net. | closed_profit, 0.25 SOL profit. |
| T12 | P04 | Spend 1 SOL and fully exit for exactly 1. | closed_even, recovered and zero profit. |
| T13 | P04 | Fully exit one lamport below cost. | closed_loss even if the display rounds to 1.00. |
| T14 | P04 | Sell part for 0.70 net after paying 1. | open_outstanding, regardless of the chart high. |
| T15 | P04 | Sell another part for 0.40 net with 20 units left. | open_recovered and no full exit. |
| T16 | P04 | Add a 0.50 buy after T15. | Current recovery drops below cost. Preserve the first recovery time. |
| T17 | P06 | A routed swap emits three pool legs. | Count one owner-level purchase and charge the network fee once. |
| T18 | P06 | Create and close wrapped SOL accounts with a rent refund. | Exclude rent movements and avoid duplicating native SOL. |
| T19 | P06 | A sponsor pays the fee and a second swap fails. | Exclude the sponsor fee and failed swap from purchase outlay. |
| T20 | P06 | A holder transfers all tokens away without attributable sale proceeds. | unresolved with transfer reason. Never infer a closed loss. |
| T21 | P06 | Prior inventory, missing initial state or unsupported quote. | Retain the affected owner and explain the unresolved reason. |
| T22 | P04 | Compare 100 × cost and one lamport less. | Only the exact threshold qualifies for a 100× recovery. |
| T23 | P04 | Negative inventory or zero purchase outlay. | Reject the accounting result and suppress the multiple. |

## 3. Replay, publishing and reliability

| Test | PRD | Setup and action | Expected result |
|---|---|---|---|
| T24 | P05 | Scrub to before a buyer enters, then past their first sale. | Pending and entered counts match the table in both directions. |
| T25 | P05 | Navigate with keyboard and reduced motion. | Every checkpoint, legend and receipt is accessible with playback stopped. |
| T26 | P07 | No wallets enter in the last interval. | Empty group label and no misleading percentage. |
| T27 | P08 | Publish with ten unresolved wallets. | Card shows the full denominator, unknown count, cutoff, method and evidence. |
| T28 | P09 | Sale exactly at 24 hours, another one second later. | Only the first sale affects 24 hours. Both appear at seven days. |
| T29 | P09 | Run the supplied 100-wallet replay at both cutoffs. | Same IDs. 22 then 32 recovered. 12 then 22 closed above cost. |
| T30 | P08 | Crash after ingesting a page, then retry twice. | One logical page and one resulting economic event per action. |
| T31 | P08 | Two workers publish concurrently while one loses its lease. | A single complete report revision is visible. |
| T32 | P08 | A correction changes the original sample. | A new sample version has its own checkpoints. Old links still resolve. |
| T33 | P10 | Paste hostile HTML, private network URL or redirect. | Escape rendered text and reject unsafe fetches. Keep secrets out of responses. |
| T34 | P03, P10 | Provider rate-limits a refresh or credentials lack range access. | Respect retry delays, distinguish access failure, preserve dated evidence and attribution. |

## Release gates

Run deterministic accounting tests on every change. Use recorded, permitted provider payloads for adapter tests and mocked clocks for cutoff tests. In a separate integration job, reconcile a real case with finalized Solana receipts. Verify the public share page from a signed-out browser and inspect the rendered attribution. Do not publish a real-case claim until a second reviewer can reproduce the numerator and denominator.

## Offline fixture check

Run `python3 verify_fixture.py` in this directory. The script recomputes balances from synthetic gross amounts and costs for each checkpoint. It rejects duplicate wallets, malformed event order, invalid inventory and mismatched expected totals. It does not call live services or certify production coverage.
