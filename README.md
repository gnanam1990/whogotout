# WhoGotOut? · Build pack

**The chart says 100×. How many buyers actually got their money back?**

A proposed Solana research app for the CoinGecko × Superteam Long Tail hackathon, Analytics, Data & Media. A moderator can paste a public token call, follow a fixed group of buyers and publish a replay backed by their transactions.

## Start here

| File | Use it to |
|---|---|
| [PRD](PRD.md) | Decide what users see, what to ship first and how to measure success. |
| [Technical design](TECHNICAL-DESIGN.md) | Implement the data pipeline, state model, endpoints and wallet accounting. |
| [Test-driven development plan](TDD.md) | Work through 34 acceptance cases in dependency order. |
| [Demo rulebook](DEMO-RULEBOOK.md) | Rehearse the three-minute story and verify checkpoint arithmetic. |
| [Hackathon requirements](HACKATHON.md) | Prepare the repository, attribution, live evidence and submission. |
| [Original concept](CONCEPT.md) | Review research, comparisons, user stories and the broader product direction. |

## Check the example locally

Extract this folder, open a terminal in it and run `py -3 verify_fixture.py` on Windows or `python3 verify_fixture.py` on macOS or Linux. Python 3.9+ is enough. The checker reads [demo-fixture.json](demo-fixture.json) offline. All wallet labels and events are synthetic.

| Checkpoint | Wallets | Recovered cost | Closed above cost | Unresolved |
|---|---:|---:|---:|---:|
| 24 hours | 100 | 22 | 12 | 10 |
| 7 days | 100 | 32 | 22 | 10 |

This pack contains specifications and an executable accounting example. The web app, live ingestion and public case study are future implementation work. The first engineering milestone is to verify one real Solana swap from a CoinGecko trade row through the final wallet balance changes.
