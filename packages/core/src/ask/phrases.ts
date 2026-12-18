/*
 * Every sentence an Ask screen can show. The model never writes text: it picks a title key and a
 * note key, and the host shows the sentence below. So no count, number word, link, advice or
 * guess about who owns a wallet can come from the model. program.ts decides when each key is true
 * for the facts (for example, "nobody is stuck" only when no wallet is stuck).
 */

export const ASK_TITLES = {
  recovered: 'Who got their money back',
  stuck: 'Still holding below cost',
  nobody_stuck: 'Nobody is stuck below cost',
  wallet: 'One wallet, step by step',
  wallet_missing: 'That wallet is not in this sample',
  groups: 'Early buyers against later buyers',
  price: 'The price path after the call',
  overview: 'This report at a glance'
} as const;

export type AskTitleKey = keyof typeof ASK_TITLES;
export const TITLE_KEYS = Object.keys(ASK_TITLES) as [AskTitleKey, ...AskTitleKey[]];

export const NOTE_TONES = ['info', 'warn', 'ok'] as const;
export type NoteTone = (typeof NOTE_TONES)[number];

export const ASK_NOTES = {
  recovered_meaning: {
    text: 'Recovered means sales returned at least the full cost. Unresolved wallets stay in the total.',
    tone: 'info'
  },
  stuck_meaning: {
    text: 'These wallets still hold tokens and their sales have not covered their cost yet.',
    tone: 'warn'
  },
  nobody_stuck: { text: 'No wallet is still holding below its cost at this checkpoint.', tone: 'ok' },
  wallet_receipt: {
    text: 'The receipt uses this wallet’s own buys and sells. It says nothing about who controls the wallet.',
    tone: 'info'
  },
  wallet_missing: { text: 'Ask about a wallet code shown in the grid, such as the ones in the table.', tone: 'warn' },
  groups_meaning: {
    text: 'Groups follow each wallet’s first buy after the call. Unresolved wallets stay in every total.',
    tone: 'info'
  },
  price_meaning: { text: 'The chart shows the token price multiple, not what any wallet earned.', tone: 'info' },
  overview_hint: { text: 'Ask who got their money back, who is still stuck, or open a wallet by its code.', tone: 'info' },
  clamped: {
    text: 'This report stops before the checkpoint you asked about. Open the later report for the full window.',
    tone: 'warn'
  }
} as const satisfies Record<string, { text: string; tone: NoteTone }>;

export type AskNoteKey = keyof typeof ASK_NOTES;
export const NOTE_KEYS = Object.keys(ASK_NOTES) as [AskNoteKey, ...AskNoteKey[]];
