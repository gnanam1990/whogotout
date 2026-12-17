# Burn The Chat post draft: WhoGotOut

This is a draft. Nothing here has been posted. Record the video and post it yourself after you check the live demo.

## Post

**Name:** WhoGotOut? Ask the replay

**One line:** Ask "who actually got their money back?" about a 100× token call. OpenUI builds a different screen for each question, and every number comes from WhoGotOut's exact wallet accounting, not from the model.

**Track:** Application. It is also a Monid candidate, but Monid X data is not integrated yet (see Limits).

**Repo:** https://github.com/gnanam1990/whogotout

**Demo:** https://gnanam1990.github.io/whogotout/ (synthetic rehearsal; it plays recorded OpenUI streams, so no key is needed)

**Video:** `<add link after recording>`

**Team:** `<teammate name and @handle, or remove this line if solo>`

**OpenUI does:** it picks and orders the components that answer each question (headline, wallet dots, wallet rows, a wallet receipt, entry-group comparison, price context). The host fills in every number from the report. The model never writes a sentence: titles and notes are fixed phrases chosen by key, and the server rejects unknown ids, keys that are not true for the facts and actions it did not offer.

## Video script (about 1 minute)

| Time | On screen | Voice-over |
|---|---|---|
| 0–5 s | The report page with the "100×" price chart | "The chart says 100×. How many buyers actually got their money back?" |
| 5–15 s | Click **"How many of the first 100 buyers got their money back by 24 hours?"** The headline streams in with the dot grid. | "OpenUI picks a headline and the wallet dots. 22 of 100 recovered their full cost, and the 10 unresolved wallets stay in the total." |
| 15–25 s | Click **"Show me who is still stuck"**. A state chip and the wallet rows appear; the grid shows only the stuck wallets in colour. | "A different question gets a different screen. 32 wallets are still below cost." |
| 25–35 s | Click **"Open W059 in the evidence panel"** on the answer, then ask **"Open wallet W014"**. | "Answer buttons can only navigate. This opens the wallet's evidence, buy by buy." |
| 35–45 s | Click **"Did early buyers do better than late ones?"**. The entry-group comparison appears. | "Entry groups side by side: first 30 seconds against the rest." |
| 45–55 s | Point at the mode label "no model · every number from WhoGotOut" and the "Synthetic rehearsal data" tag. Open **"View the OpenUI Lang program"**. | "The model only chooses the layout. It never sees a count and never writes a sentence. Anything else is rejected, and a code-built layout is shown." |
| 55–60 s | The repo link | "WhoGotOut on GitHub. OpenUI builds the screen; the accounting stays exact." |

## Before posting

- [ ] OpenUI does real work: the four demo questions give four different screens.
- [ ] Replay mode works without a key, on Pages and locally.
- [ ] Every number on screen traces back to the report facts.
- [ ] The video says the data is a synthetic rehearsal.
- [ ] No keys, private data or wallet-owner guesses appear in the video.

## Limits to keep honest in the post

- The demo data is synthetic. No real wallets are shown.
- Live model mode exists but has only been tested against a fake provider.
- Questions are matched to six intents by keywords; anything else gets the overview screen.
- Monid X post data is not integrated, because it is a paid source. The call time is still labelled manual.
