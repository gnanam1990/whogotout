import { qualifiesHundredX } from '../accounting.js';
import { entryGroupForDelay } from '../discovery.js';
import { computeReplaySnapshot, explainWalletAccounting, stableFingerprint } from '../report.js';
import {
  WALLET_STATES,
  type EntryGroupSummary,
  type ReplayReport,
  type ReplaySnapshot,
  type SyntheticWalletInput,
  type VerificationType,
  type WalletState
} from '../types.js';
import { ENTRY_GROUP_KEYS, type AskActionName } from './spec.js';

/*
 * The Query tools behind "Ask WhoGotOut". Each one is a thin call into the existing accounting code
 * (computeReplaySnapshot, explainWalletAccounting, qualifiesHundredX) and returns plain JSON. The model
 * never sees these numbers: it gets references only, and the host renders figures from these facts.
 */

export const SUMMARY_ID = 'summary';
export const MARKET_ID = 'price';

const CHECKPOINT_SECONDS = { '24h': 86_400, '7d': 604_800 } as const;
type Checkpoint = keyof typeof CHECKPOINT_SECONDS;

export interface SummaryFact {
  id: typeof SUMMARY_ID;
  reportId: string;
  atSeconds: number;
  atLabel: string;
  sampleSize: number;
  enteredCount: number;
  pendingCount: number;
  recoveredCount: number;
  closedProfitCount: number;
  unresolvedCount: number;
  hundredXCount: number;
  synthetic: boolean;
  verificationType: VerificationType;
  /** True when the question asked for a later checkpoint than this report covers. */
  clamped: boolean;
}

export interface StateFact {
  state: WalletState;
  count: number;
  walletIds: string[];
}

export interface GroupFact {
  key: EntryGroupSummary['key'];
  label: string;
  entered: number;
  recovered: number;
  closedProfit: number;
  stuck: number;
  unresolved: number;
}

export interface WalletFact {
  walletId: string;
  rank: number;
  entered: boolean;
  state: WalletState | null;
  firstBuyElapsedSeconds: number | null;
  purchasedLamports: string;
  proceedsLamports: string;
  netProfitLamports: string;
  inventoryUnits: string;
  explanation: string;
}

export interface MarketFact {
  id: typeof MARKET_ID;
  synthetic: boolean;
  peakMultiple: number;
  peakElapsedSeconds: number;
  attribution: string;
}

export interface AskFacts {
  reportId: string;
  atSeconds: number;
  summary: SummaryFact;
  states: StateFact[];
  groups: GroupFact[];
  wallet: WalletFact | null;
  /** The wallet code the question named, even when it is not in the sample, else null. */
  askedWalletId: string | null;
  market: MarketFact;
  /** The other report to offer when the question asked beyond this one, else null. */
  checkpointTarget: Checkpoint | null;
  /** Navigation actions the host offers for these facts. */
  actions: AskActionName[];
}

/** Rebuilds the accounting input from a published report, so a snapshot uses the same events. */
export function walletInputsFromReport(report: ReplayReport): SyntheticWalletInput[] {
  return report.wallets.map((row) => ({
    id: row.walletId,
    ...(row.accounting.unresolvedReason ? { unresolvedReason: row.accounting.unresolvedReason } : {}),
    events: row.accounting.events.map((event) => ({
      elapsedSeconds: event.elapsedSeconds,
      side: event.side,
      units: Number(event.units),
      grossLamports: Number(event.grossLamports),
      feeLamports: Number(event.feeLamports),
      signature: event.signature
    }))
  }));
}

function snapshotAt(report: ReplayReport, atSeconds: number): ReplaySnapshot {
  return computeReplaySnapshot(walletInputsFromReport(report), atSeconds, report.cutoffSeconds);
}

function clampSeconds(report: ReplayReport, atSeconds: number): number {
  return Math.min(Math.max(0, Math.floor(atSeconds)), report.cutoffSeconds);
}

function labelFor(report: ReplayReport, atSeconds: number): string {
  if (atSeconds === report.cutoffSeconds) return report.cutoffLabel;
  if (atSeconds === CHECKPOINT_SECONDS['24h']) return '24 hours';
  if (atSeconds === CHECKPOINT_SECONDS['7d']) return '7 days';
  return `${Math.floor(atSeconds / 3600)} hours`;
}

/** Query tool `report_summary`: the headline counts at one time, out of the whole sample. */
export function reportSummary(report: ReplayReport, atSeconds: number, clamped = false): SummaryFact {
  const at = clampSeconds(report, atSeconds);
  const snapshot = snapshotAt(report, at);
  const hundredXCount = snapshot.wallets.filter((wallet) =>
    qualifiesHundredX(BigInt(wallet.accounting.purchasedLamports), BigInt(wallet.accounting.proceedsLamports))
  ).length;
  return {
    id: SUMMARY_ID,
    reportId: report.reportId,
    atSeconds: at,
    atLabel: labelFor(report, at),
    sampleSize: report.sample.size,
    enteredCount: snapshot.enteredCount,
    pendingCount: report.sample.size - snapshot.enteredCount,
    recoveredCount: snapshot.recoveredCount,
    closedProfitCount: snapshot.counts.closed_profit,
    unresolvedCount: snapshot.unresolvedCount,
    hundredXCount,
    synthetic: report.synthetic,
    verificationType: report.verificationType,
    clamped
  };
}

/** Query tool `wallet_states(atSeconds, state?)`: every state with its wallets, in sample order. */
export function walletStates(report: ReplayReport, atSeconds: number, state?: WalletState): StateFact[] {
  const snapshot = snapshotAt(report, clampSeconds(report, atSeconds));
  const wanted = state ? [state] : [...WALLET_STATES];
  return wanted.map((entry) => {
    const walletIds = snapshot.wallets.filter((wallet) => wallet.state === entry).map((wallet) => wallet.walletId);
    return { state: entry, count: walletIds.length, walletIds };
  });
}

/** Query tool `wallet_detail`: one wallet's accounting at one time, or null when it is not in the sample. */
export function walletDetail(report: ReplayReport, walletId: string, atSeconds: number): WalletFact | null {
  const row = report.wallets.find((wallet) => wallet.walletId === walletId);
  if (!row) return null;
  const snap = snapshotAt(report, clampSeconds(report, atSeconds)).wallets.find((wallet) => wallet.walletId === walletId);
  const accounting = snap?.accounting;
  return {
    walletId: row.walletId,
    rank: row.rank,
    entered: Boolean(snap),
    state: snap?.state ?? null,
    firstBuyElapsedSeconds: row.firstBuyElapsedSeconds,
    purchasedLamports: accounting?.purchasedLamports ?? '0',
    proceedsLamports: accounting?.proceedsLamports ?? '0',
    netProfitLamports: accounting?.netProfitLamports ?? '0',
    inventoryUnits: accounting?.inventoryUnits ?? '0',
    explanation: accounting ? explainWalletAccounting(accounting) : 'This wallet had not bought yet at this time.'
  };
}

const GROUP_LABELS: Record<EntryGroupSummary['key'], string> = {
  'first-30s': 'First 30 seconds',
  'next-270s': 'Next 4.5 minutes',
  'remaining-1500s': 'Remaining 25 minutes'
};

const RECOVERED: readonly WalletState[] = ['closed_profit', 'closed_even', 'open_recovered'];

/** Query tool `entry_groups`: outcomes by how soon each wallet first bought after the call. */
export function entryGroups(report: ReplayReport, atSeconds: number): GroupFact[] {
  const snapshot = snapshotAt(report, clampSeconds(report, atSeconds));
  return ENTRY_GROUP_KEYS.map((key) => {
    const members = snapshot.wallets.filter((wallet) => entryGroupForDelay(wallet.firstBuyElapsedSeconds) === key);
    const count = (test: (state: WalletState) => boolean) => members.filter((wallet) => test(wallet.state)).length;
    return {
      key,
      label: GROUP_LABELS[key],
      entered: members.length,
      recovered: count((state) => RECOVERED.includes(state)),
      closedProfit: count((state) => state === 'closed_profit'),
      stuck: count((state) => state === 'open_outstanding'),
      unresolved: count((state) => state === 'unresolved')
    };
  });
}

/** The checkpoint a question names, in seconds after the call, or null when it names none. */
export function requestedSeconds(question: string): number | null {
  if (/\b(7|seven)[\s-]*(d|days?)\b|\bweek\b/i.test(question)) return CHECKPOINT_SECONDS['7d'];
  if (/\b24[\s-]*(h|hrs?|hours?)\b|\b(one|a|first)\s+day\b/i.test(question)) return CHECKPOINT_SECONDS['24h'];
  return null;
}

/** The wallet code a question names, normalised, or null. */
export function walletIdIn(question: string): string | null {
  const match = /\bw(\d{3})\b/i.exec(question);
  return match?.[1] ? `W${match[1]}` : null;
}

/** Runs the Query tools a question needs and returns the facts the answer may show. */
export function buildAskFacts(report: ReplayReport, input: { question: string; atSeconds?: number | undefined }): AskFacts {
  const requested = input.atSeconds ?? requestedSeconds(input.question) ?? report.cutoffSeconds;
  // A question past this report is flagged only when a later report exists to send the reader to.
  const clamped = requested > report.cutoffSeconds && report.cutoffSeconds < CHECKPOINT_SECONDS['7d'];
  const atSeconds = clampSeconds(report, requested);
  const walletId = walletIdIn(input.question);
  const wallet = walletId ? walletDetail(report, walletId, atSeconds) : null;
  const states = walletStates(report, atSeconds);
  const checkpointTarget: Checkpoint | null = clamped ? '7d' : null;
  const showsWallets = states.some((entry) => entry.count > 0) || wallet !== null;
  return {
    reportId: report.reportId,
    atSeconds,
    summary: reportSummary(report, atSeconds, clamped),
    states,
    groups: entryGroups(report, atSeconds),
    wallet,
    askedWalletId: walletId,
    market: {
      id: MARKET_ID,
      synthetic: report.market.synthetic,
      peakMultiple: report.market.peakMultiple,
      peakElapsedSeconds: report.market.peakElapsedSeconds,
      attribution: report.market.attribution
    },
    checkpointTarget,
    actions: [...(showsWallets ? (['OpenWallet'] as const) : []), ...(checkpointTarget ? (['OpenCheckpoint'] as const) : [])]
  };
}

/** A short, stable digest of the facts, so the client can tell which facts an answer was built on. */
export function factsDigest(facts: AskFacts): string {
  return `fnv1a-${stableFingerprint([JSON.stringify(facts)])}`;
}
