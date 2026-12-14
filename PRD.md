# WhoGotOut? · Product requirements

Version 1.0 · 14 December 2026 · Proposed release · Analytics, Data & Media

## Decision and user

A Telegram moderator needs to decide whether to pin a viral profit claim. She sees a price chart and a screenshot of one winning trade. She needs to know when the claim appeared, what later buyers paid, how much came back through sales and how many outcomes cannot be established. A community member should be able to check her conclusion without connecting a wallet.

**Primary outcome:** within one replay, a reader can explain the difference between the chart peak, recovering purchase costs and closing a profitable position. The reader can open the transaction evidence behind a wallet's classification.

## The main journey

1. Paste the original call URL. Confirm the post time in UTC and the exact Solana mint. If the original cannot be verified, enter the mint and time manually. That report carries the label “Manual timestamp” everywhere.
2. Review the token identity, source, time, selected price pool, quote currency, claim baseline and data coverage. If the claimed baseline predates the post, draw both points separately.
3. Watch accounts enter as the price moves. Stop at the high, jump to 24 hours, or jump to seven days when that checkpoint is available.
4. Select a wallet marker or table row. Inspect purchases, sale proceeds, fees, remaining inventory and explorer links. Read a precise reason for any unknown result.
5. Share the dated report. Return later through the same case link to see the next checkpoint or a documented correction.

## First release

| ID | Requirement | Acceptance rule |
|---|---|---|
| P01 | Identify one public claim | Exact mint and source time required. Ambiguous symbols prompt a choice. Manual cases carry their provenance into exports. |
| P02 | Select a reproducible group | Follow up to 100 distinct observed buyer owners in 30 minutes. Retain unknowns and prior holders. Never substitute later winners. |
| P03 | Show evidence coverage | Distinguish complete discovery, partial discovery, an individual unknown and an unfinished checkpoint. Suppress first-100 claims when ordering or discovery is incomplete. |
| P04 | Explain capital recovery | Publish six mutually exclusive states, total buyers, confirmed recoveries, profitable full exits and unknowns. Show the recovery multiple separately from chart return. |
| P05 | Make the timeline inspectable | Play, pause, scrub, change speed and jump to checkpoints. The dot view, accessible table and totals agree at every step. |
| P06 | Explain one wallet | Show cash movements, inventory, timestamps, fees and evidence links. Flag any unsupported transaction that prevents a conclusion. |
| P07 | Compare entry times | Display the three fixed time groups with counts, coverage and denominators. Preserve empty groups. |
| P08 | Publish a reproducible result | A report version has a permanent URL, observation cutoff, sample definition, method, sources and correction history. |
| P09 | Follow the same wallets | The seven-day result uses the original membership and links to the 24-hour report. Later trades cannot change an earlier snapshot. |
| P10 | Protect users and evidence | Public lookup requires no signature or seed phrase. Sanitize pasted content, restrict external fetches and display CoinGecko attribution on all data views. |

## Screen contracts

**Start.** Offer a documented example and a URL or mint input. A failed URL fetch preserves the input and offers a manually labelled replay. Never use the token ticker as a fallback identity.

**Money Flow Cinema.** A time-aligned price chart sits above a grid with one stable position per wallet. A hollow marker indicates an open position, a solid marker a close and a question mark missing evidence. Labels and patterns remain readable without colour. Before entry, a marker is pending. Pending buyers remain outside the current outcome counts. Show both entered and final sample counts.

**Wallet evidence.** Explain the last state change in one sentence. For example, “Sales have returned 1.10 SOL of 1.00 SOL spent. 20 units remain.” Show cumulative amounts alongside the underlying transactions. Users can copy the mint and inspect the original receipt.

**Share page.** Lead with a sentence like “22 of 100 observed wallets recovered their outlay within 24 hours. 10 outcomes remain unresolved.” This is synthetic example copy. Show sample limitations beside the result. Do not imply that buyers followed the author or that a wallet is a unique person.

## Scope decisions

Start with read-only Solana mainnet evidence, SOL-quoted swaps, supported routes, and wallets with reconstructable owner-level balances. The evidence view remains available for incomplete cases. No trade execution, custody or identity attribution is needed. Defer cross-currency accounting, position matching across owners and causal claims.

## Expansion plan

| Release | Deliverable | Evidence needed to advance |
|---|---|---|
| 1 · Public replay | A fully traceable case and a contrasting incomplete case | An independent reader can reproduce one wallet and the published totals. |
| 2 · Community monitoring | Opt-in Telegram and Discord capture, source history, revisions and scheduled follow-ups | Measure how often groups return for follow-ups and share weak calls. Show when monitoring began. |
| 3 · Personal review | Public address lookup across cases, entry delays, repeated costs and simulated alternatives | Users can identify which figures came from transactions and which came from assumptions. |
| 4 · Liquidity research | Size-specific executable quotes, replayed pool conditions, shared funding indicators and sensitivity analysis | Label quote time, size, route and assumptions. Treat shared funding as a research lead. |
| 5 · Publishing | Embeddable charts, exports, moderation workflows and a versioned API | External publishers reproduce and cite reports. Review data redistribution terms before export. |

## Pilot measures and decisions

- **Comprehension.** Ask five first-time readers to distinguish “recovered cost” from “closed profit” and find an unknown wallet. Aim for four correct unassisted responses.
- **Accuracy.** Review all reported state transitions in the first published case. A known arithmetic discrepancy or fabricated receipt blocks release.
- **Coverage.** Track complete discovery cases divided by all requested cases, and unresolved wallets divided by all selected wallets. Publish both denominators.
- **Return use.** Among readers who opened the first report before day seven, measure the fraction returning for the later checkpoint. Use opt-in aggregate analytics.
- **Business hypothesis.** Public reports remain free. Test willingness to pay for channel monitoring, private research workspaces and publisher embeds after observing repeated use.

The main product risk is selection bias. A moderator can submit only successful calls. Compare sources only after prospective monitoring with disclosed start times, sample sizes, missing posts and matched market conditions.
