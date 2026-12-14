# Long Tail · CoinGecko API × Superteam on Solana

**Project:** WhoGotOut?  
**Selected track:** Analytics, Data & Media  
**Implementation status:** Working public repository and static synthetic rehearsal; live evidence case and demo recording are still pending.

[Original X announcement](https://x.com/coingecko_api/status/2131736122598523119) · [Event](https://superteam.fun/earn/hackathon/long-tail) · [Official listing and submission](https://superteam.fun/earn/listing/long-tail-analytics-data-and-media-with-coingecko-data/)

## Submission pitch

A token can touch a spectacular price while many buyers still have their capital tied up. WhoGotOut follows a fixed group of observed buyers after a public Solana token call. Readers can replay purchases and sales, inspect transaction-backed evidence, compare entry timing, and see which outcomes remain unknown.

## Judging-criteria evidence

| Criterion | Evidence in this repository |
|---|---|
| Usefulness | A moderator can open the documented rehearsal, scrub the timeline, inspect a wallet, and share a denominator-preserving outcome card. |
| CoinGecko data | `apps/api/src/providers/coingecko.ts` implements the server-side trades-range adapter, 30-day/future-range guards, cursor input, retry context, and credential redaction. Live market views are required to carry CoinGecko attribution. |
| Execution | `npm run verify:fixture`, `npm run verify`, and `npm run test:e2e` reproduce the implementation locally; GitHub Actions runs the same gates. |
| Solana | `apps/api/src/providers/solana.ts` reads finalized `jsonParsed` transactions without signing or wallet authority. Core accounting preserves exact integer owner-level outcomes and unresolved evidence gaps. |
| Design and demo | The Money Flow Cinema uses one shared timeline, labelled wallet states, a data table, keyboard-operable controls, mobile layouts, and WCAG-checked public journeys. |
| Original insight | The headline compares chart performance with measured capital recovery while keeping unknown outcomes visible in the denominator. |

## Repository and submission checklist

- [x] Build a working app and provide a public GitHub repository: <https://github.com/gnanam1990/whogotout>
- [x] Provide a public static rehearsal URL: <https://gnanam1990.github.io/whogotout/> (synthetic fixture, clearly labelled)
- [x] Submit-in-one-track preparation is limited to Analytics, Data & Media.
- [x] Include setup instructions and a placeholder-only `.env.example`.
- [x] Include two to four screenshots in `docs/screenshots/` and link them from the README.
- [x] Include README sections titled “How CoinGecko API is used” and “How Solana is used”.
- [x] State CoinGecko attribution requirements wherever market data use is described.
- [x] Verify published fixture arithmetic offline; do not fabricate live results when provider credentials are absent.
- [ ] Produce and verify one real Solana/CoinGecko evidence case with an Analyst-or-higher key and archival RPC coverage.
- [ ] Record a publicly accessible video of three minutes or less and test every link while signed out.
- [ ] Confirm the applicable eligibility terms and keep the submission confirmation.

## Handoff record

| Item | Current value |
|---|---|
| Public app | <https://gnanam1990.github.io/whogotout/> (static synthetic rehearsal) |
| Repository | <https://github.com/gnanam1990/whogotout> |
| Immutable implementation checkpoint | `v0.1.0` release tag for the verified synthetic-rehearsal implementation |
| Evidence case and report revision | Synthetic rehearsal only; live case pending credentials and reconciliation |
| Demo recording | Pending |
| Submission confirmation | Pending |

## Important honesty boundary

The current public demo does **not** claim live market or wallet coverage. It demonstrates the exact accounting, replay, accessibility, publishing, and failure-closed provider posture using the documented synthetic fixture. A hackathon submission that implies live evidence before the pending live-evidence case exists would be misleading.
