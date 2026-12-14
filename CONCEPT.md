# WhoGotOut?

**The chart says 100×. How many buyers actually got their money back?**

Product brief and demo plan · 14 December 2026 · Proposed build  
CoinGecko × Superteam Long Tail on Solana · **Analytics, Data & Media**  
[Organizer announcement](https://x.com/coingecko_api/status/2131736122598523119) · [Hackathon](https://superteam.fun/earn/hackathon/long-tail) · [Official track brief](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data/)

## The experience

A moderator sees a screenshot celebrating a 100× Solana token call. Before pinning it, she pastes the original post into WhoGotOut. The app verifies the token mint and publication time, then replays what happened to the first 100 distinct wallets observed buying in the next 30 minutes.

At the chart peak, she pauses. Which wallets had already sold? How many had recovered their purchase cost? She moves forward to 24 hours, opens one wallet's receipts, and shares the replay with her group. Seven days later the same link shows an updated result for the same wallets.

The headline always includes the sample size, observation window and number of unresolved wallets. A wallet can belong to a bot, a trader with several addresses or an intermediary. The timing of a purchase alone cannot establish who saw the post or why they bought.

## Why people would come back

| User | Recurring question | Product action |
|---|---|---|
| Community member | Did the advertised move happen before I could see the post? | Compare the original post, the chart peak and actual entries on one timeline. |
| Trader | Did I recover my capital, and how did my entry differ from others? | Look up a public wallet and open the buys, sales, charges and remaining position. |
| Moderator | Does this channel publish its weak calls too? | Track every captured call from a monitored source and publish scheduled follow-ups. |
| Researcher or journalist | Can a reader reproduce the headline? | Embed a dated replay with the exact mint, method, coverage and transaction links. |

Solana users have described how delayed entries and slippage change their results when copying trades. MemeSonar examined 5,092 selected Solana calls and reported that the price was higher after one hour in 29% of cases. WhoGotOut asks a separate question about the proceeds wallets actually received. [User discussion](https://www.reddit.com/r/solana/comments/1dl394h/how_fast_is_copy_trade/) · [MemeSonar research](https://memesonar.app/blog/top-crypto-twitter-accounts-by-call-accuracy)

## Money Flow Cinema

The main screen pairs a price chart with one dot per wallet. The chart and dots share a playhead. Before a wallet enters, its place stays empty. A buy brings it into view. A sale changes its recovery meter. A full exit changes its shape. Text labels and a keyboard-accessible table convey the same information as the animation.

**Illustrative replay at 24 hours.** These numbers describe a fictional test case. They are suitable for testing the interface. A published case must link to the evidence for its own counts.

| Wallet state | Count | What the reader can conclude |
|---|---:|---|
| Closed above cost | 12 | Sales returned more than the total purchase outlay. |
| Closed at cost | 2 | Sales recovered exactly the amount spent. |
| Closed below cost | 36 | The position is closed and the wallet recovered less than it spent. |
| Open, cost recovered | 8 | Sales covered the original outlay and some tokens remain. |
| Open, cost outstanding | 32 | Some tokens remain and sales have yet to cover the outlay. |
| Unresolved | 10 | Available records cannot support a reliable classification. |
| **Total** | **100** | **22 wallets demonstrably recovered their cost. 12 fully exited above cost.** |

A reader can select any count to inspect the wallets behind it. The 100× badge requires verified net sale proceeds of at least 100 times purchase outlay. A price high alone never earns that badge.

### One wallet, two different milestones

Assume one wallet spends **1.00 SOL** including costs. Its first sale returns **0.70 SOL** net. Its second returns **0.40 SOL** net, with tokens still in the wallet. The replay now says **1.10 SOL recovered · position open**. A final sale returns **0.15 SOL** net. The wallet closes with **1.25 SOL received** and **0.25 SOL profit**. Each sale links to its transaction.

## From a post to a result

~~~mermaid
flowchart TD
    A[Reader pastes the original post] --> B{Mint and time verified?}
    B -->|No| C[Request missing evidence or label a manual replay]
    B -->|Yes| D[CoinGecko finds trades and price history across pools]
    D --> E[Fix the buyer list and record coverage]
    E --> F[Check finalized Solana transactions and starting balances]
    F --> G{Can the position be reconciled?}
    G -->|Yes| H[Calculate proceeds, costs and token balance]
    G -->|No| I[Keep the wallet visible with a reason]
    H --> J[Publish the replay and evidence at 24 hours]
    I --> J
    J --> K[Recheck the same wallets at seven days]
~~~

### What makes the result trustworthy

1. **Verify the claim.** Store the source URL, original publication time in UTC, first capture time, exact mint and claimed baseline. If the source is unavailable, accept a mint and timestamp for a clearly labelled manual replay. A ticker alone cannot identify a token. Show whether the claimed peak came before publication.
2. **Freeze the sample.** Take up to 100 distinct observed net-buying wallet owners in the first 30 minutes. Use finalized slot and transaction order where available. Count a wallet once even when it swaps through several pools. Record uncertain time boundaries. If early coverage is incomplete, label the sample partial and withhold any definitive first-100 claim.
3. **Reconstruct each position.** Start with SOL-quoted swaps. Check opening inventory, reconcile SOL and wrapped SOL, and aggregate multi-hop swaps by owner, mint and transaction. Track fees and tips once. Separate refundable account rent from trading costs. Keep pre-existing inventory, unexplained transfers and insufficient archival data visible as unresolved when they prevent attribution.
4. **Follow proceeds through time.** At each checkpoint, include all attributable purchases and sales through that point, including repeat buys. Purchase outlay equals amounts paid plus attributable buy costs. Net proceeds equal amounts received less attributable sale costs. Recovery multiple equals net proceeds divided by purchase outlay. Count unsold tokens separately. Recalculate after a new buy.
5. **Publish the denominator.** Compare first entries in the first 30 seconds, the next 4½ minutes and the remaining 25 minutes. Show the size of each group, empty intervals and unresolved cases. Keep the original sample fixed for follow-ups. Link corrections to prior versions.

## CoinGecko and Solana integration

| Data source | Why the product needs it |
|---|---|
| [CoinGecko trades by token and time range](https://docs.coingecko.com/reference/token-trades-contract-address-range) | Discover the trade sequence across indexed pools for the exact mint. Follow each cursor, deduplicate overlaps and retain transaction identifiers. |
| [CoinGecko top pools](https://docs.coingecko.com/reference/top-pools-contract-address) and [pool OHLCV](https://docs.coingecko.com/reference/pool-ohlcv-contract-address) | Identify relevant venues and reconstruct the price path. Label the pool, quote currency and time resolution. Check which pools existed at the time of the call. |
| [CoinGecko pool trade history](https://docs.coingecko.com/reference/pool-trades-contract-address-range) | Investigate a reported peak and show the size of trades around it. A tiny trade at the high can be easy to miss on a chart. |
| [Solana finalized transactions](https://solana.com/developers/docs/rpc/http/gettransaction) and [address history](https://solana.com/docs/rpc/http/getsignaturesforaddress) | Verify actual wallet changes, costs and transfer paths using transaction metadata and historical token accounts. Link each supported outcome to its receipts. |

CoinGecko's time-range trade endpoints require Analyst access or higher and allow a maximum 30-day interval per request. Historical coverage and archival Solana access must be tested on the selected case. If earlier activity is missing, begin collecting a new case prospectively. Store source timestamps and the last complete cursor so interrupted jobs can resume without double counting.

## Three-minute judge walkthrough

| Time | What happens on screen |
|---|---|
| 0:00–0:20 | Open a documented public claim. Ask how many buyers recovered their money. Show the original timestamp and mint. |
| 0:20–0:55 | Start the replay. Pause at the chart high and reveal how many wallets had entered by then. |
| 0:55–1:30 | Jump to 24 hours. Compare recovered capital, profitable exits, open positions and unknowns by entry delay. |
| 1:30–2:05 | Open one wallet that recovered its cost before fully exiting. Follow a sale to its Solana transaction. |
| 2:05–2:30 | Open a wallet with an unexplained transfer. Show why the system withheld a profit or loss label. |
| 2:30–3:00 | Share the result card. Reopen a completed seven-day replay and verify that the wallet list stayed fixed. |

**Release check:** The six wallet states must sum to the original sample at every checkpoint. Replaying the same inputs must reproduce the same counts. A missing page, duplicate swap, earlier holding, transfer, closed-at-cost position and post-recovery rebuy each need an explicit test.

## Product roadmap

| Stage | Capabilities | Evidence of value |
|---|---|---|
| Public replay | Call analysis, Money Flow Cinema, individual receipts, fixed checkpoints and shareable cards | A reader can reproduce a result from its source and explain every excluded or unresolved case. |
| Community monitoring | Opt-in Telegram and Discord monitoring, source histories, revision records and weekly summaries | Groups return for follow-ups and share weak outcomes alongside successful calls. |
| Personal review | Read-only wallet lookup, repeated entry patterns, cost breakdowns and entry-delay simulations | A user can distinguish their observed transactions from a hypothetical delayed entry. |
| Liquidity research | Size-specific exit quotes, pool-depth scenarios and shared-funding indicators | A reader can distinguish an executable quote, an estimate and a completed sale. Shared funding remains a clue requiring review. |
| Publishing and integrations | Embeddable replays, moderator tools, research exports and wallet APIs | Independent publishers reuse results and link readers back to the evidence. |

For source comparisons, publish coverage dates, sample sizes and uncertainty. Compare similar token ages, liquidity conditions and observation windows before drawing conclusions. Keep simulation results in a separate view from transaction-backed outcomes.

## Existing work and differentiation

[TAPE](https://dorahacks.io/buidl/47915) preserves public calls. [Signal Autopsy](https://dorahacks.io/buidl/51498) measures time-based results with estimated costs. [MemeSonar](https://memesonar.app/) tracks post-call prices. [ExitReality](https://github.com/chrisdelon666/exitreality) models current exits, while [Scope](https://github.com/dkim001/scope-solana) examines price drivers and wallet flows.

WhoGotOut combines a timestamped public claim, a fixed group of observed buyers and a transaction-backed replay of capital recovery. The research scan covered 178,070 embedded Hackathon Atlas projects. It found 29 projects at or above 0.60 similarity and zero at or above 0.70. Another 1,211 records lacked embeddings. The scan is a comparison with indexed work, and uniqueness remains unproven.

## Adoption and submission

Keep individual public replays free. Test paid community monitoring, private personal analytics, publisher embeds and API access with users who return for the seven-day follow-up. Measure repeat visits, the fraction of cases with sufficient data, and how often moderators share losing calls as well as winners.

For the [Analytics, Data & Media submission](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data/), prepare a live app, a public repository, a publicly viewable video of up to three minutes and a reproducible README. Include setup instructions, an `.env.example` with placeholders, separate CoinGecko and Solana integration notes, two to four screenshots or GIFs, and a clear description of new work if reusing an existing project.
