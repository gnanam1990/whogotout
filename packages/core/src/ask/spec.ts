import { action, createLibrary, defineAction, defineComponent } from '@openuidev/lang-core';
import { z } from 'zod';
import { WALLET_STATES } from '../types.js';
import { NOTE_KEYS, TITLE_KEYS } from './phrases.js';

/*
 * The "Ask WhoGotOut" vocabulary without renderers. The API (prompt, parser, validator) and the web
 * app (React renderers in apps/web/src/ask/library.tsx) both import this one file, so the model, the
 * validator and the browser share one contract.
 *
 * Programs carry references only: the summary id, a wallet state, a wallet id, an entry group key.
 * The host looks up every count and amount from facts that the existing accounting code computed.
 * No action buys, sells, signs, posts or writes anything: actions only move the reader to a part of
 * the report screen that already exists.
 */

export const ENTRY_GROUP_KEYS = ['first-30s', 'next-270s', 'remaining-1500s'] as const;
export const CHECKPOINTS = ['24h', '7d'] as const;
export const MAX_BLOCKS = 5;

export const openWalletAction = defineAction({
  name: 'OpenWallet',
  description: 'Select one wallet in the report and scroll to its evidence panel. Changes nothing.',
  params: z.object({ walletId: z.string().describe('A wallet reference that the same block shows') })
});

export const openCheckpointAction = defineAction({
  name: 'OpenCheckpoint',
  description: 'Open the fixed report for another checkpoint. Changes nothing.',
  params: z.object({ checkpoint: z.string().describe('A checkpoint from the request, 24h or 7d') })
});

export const ASK_ACTIONS = [openWalletAction, openCheckpointAction];
export const ACTION_NAMES = ['OpenWallet', 'OpenCheckpoint'] as const;
export type AskActionName = (typeof ACTION_NAMES)[number];

// The model never writes a sentence: a note is a key, and the host shows the fixed text for it.
export const noteProps = z.object({
  key: z.enum(NOTE_KEYS).describe('A note key from the rules; the host shows its sentence')
});

export const headlineProps = z.object({
  summaryId: z.string().describe('The summary reference from the request'),
  onCheckpoint: action().optional().describe('@OpenCheckpoint with the offered checkpoint, only when offered')
});

export const priceContextProps = z.object({
  marketId: z.string().describe('The market reference from the request')
});

export const walletDotsProps = z.object({
  focus: z.enum(WALLET_STATES).optional().describe('A wallet state to highlight; omit to show every state evenly')
});

export const walletRowsProps = z.object({
  state: z.enum(WALLET_STATES).describe('The wallet state whose rows to list; it must be present in the request'),
  onOpen: action().optional().describe('@OpenWallet with the first wallet reference listed for that state')
});

export const walletReceiptProps = z.object({
  walletId: z.string().describe('The wallet reference from the request'),
  onOpen: action().optional().describe('@OpenWallet with the same wallet reference')
});

export const stateChipProps = z.object({
  state: z.enum(WALLET_STATES).describe('A wallet state; the host shows its count out of the whole sample')
});

export const entryGroupCompareProps = z.object({
  groupKeys: z.array(z.enum(ENTRY_GROUP_KEYS)).describe('Entry group references to compare, earliest first')
});

export const DESCRIPTIONS = {
  Answer: 'The single root of an answer. Holds one to five blocks, the most useful one first.',
  Note: 'One fixed sentence of context, chosen by key. The host shows the sentence.',
  Headline: 'The recovered count out of the whole sample at the checkpoint, with unresolved wallets. The host supplies every number.',
  PriceContext: 'The price path after the call with the peak marked. The host supplies the chart.',
  WalletDots: 'The grid of every wallet in the sample, coloured by state. Optionally highlights one state.',
  WalletRows: 'The accounting rows for every wallet in one state. The host supplies spent, returned and inventory.',
  WalletReceipt: 'One wallet’s receipt: its events, cost, proceeds and state. The host supplies every figure.',
  StateChip: 'One wallet state with its count out of the whole sample, unresolved wallets included.',
  EntryGroupCompare: 'Compares entry groups by how many wallets recovered their cost. The host supplies every count.'
} as const;

const NoteSpec = defineComponent({ name: 'Note', description: DESCRIPTIONS.Note, props: noteProps, component: null });
const HeadlineSpec = defineComponent({ name: 'Headline', description: DESCRIPTIONS.Headline, props: headlineProps, component: null });
const PriceContextSpec = defineComponent({ name: 'PriceContext', description: DESCRIPTIONS.PriceContext, props: priceContextProps, component: null });
const WalletDotsSpec = defineComponent({ name: 'WalletDots', description: DESCRIPTIONS.WalletDots, props: walletDotsProps, component: null });
const WalletRowsSpec = defineComponent({ name: 'WalletRows', description: DESCRIPTIONS.WalletRows, props: walletRowsProps, component: null });
const WalletReceiptSpec = defineComponent({ name: 'WalletReceipt', description: DESCRIPTIONS.WalletReceipt, props: walletReceiptProps, component: null });
const StateChipSpec = defineComponent({ name: 'StateChip', description: DESCRIPTIONS.StateChip, props: stateChipProps, component: null });
const EntryGroupCompareSpec = defineComponent({
  name: 'EntryGroupCompare',
  description: DESCRIPTIONS.EntryGroupCompare,
  props: entryGroupCompareProps,
  component: null
});

export const answerProps = z.object({
  title: z.enum(TITLE_KEYS).describe('A title key from the rules; the host shows its heading'),
  blocks: z
    .array(
      z.union([
        HeadlineSpec.ref,
        PriceContextSpec.ref,
        WalletDotsSpec.ref,
        WalletRowsSpec.ref,
        WalletReceiptSpec.ref,
        StateChipSpec.ref,
        EntryGroupCompareSpec.ref,
        NoteSpec.ref
      ])
    )
    .describe('One to five blocks in reading order, at most one of each component')
});

const AnswerSpec = defineComponent({ name: 'Answer', description: DESCRIPTIONS.Answer, props: answerProps, component: null });

export const COMPONENT_NAMES = [
  'Answer',
  'Headline',
  'PriceContext',
  'WalletDots',
  'WalletRows',
  'WalletReceipt',
  'StateChip',
  'EntryGroupCompare',
  'Note'
] as const;
export type AskComponentName = (typeof COMPONENT_NAMES)[number];

/** Renderer-free library: prompt generation and the JSON schema for the parser. */
export const askSpec = createLibrary({
  root: 'Answer',
  components: [
    AnswerSpec,
    HeadlineSpec,
    PriceContextSpec,
    WalletDotsSpec,
    WalletRowsSpec,
    WalletReceiptSpec,
    StateChipSpec,
    EntryGroupCompareSpec,
    NoteSpec
  ],
  actions: ASK_ACTIONS
});
