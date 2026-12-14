export const WALLET_STATES = [
  'closed_profit',
  'closed_even',
  'closed_loss',
  'open_recovered',
  'open_outstanding',
  'unresolved'
] as const;

export type WalletState = (typeof WALLET_STATES)[number];
export type StateCounts = Record<WalletState, number>;
export type VerificationType = 'verified' | 'manual';

export interface SyntheticEventInput {
  elapsedSeconds: number;
  side: 'buy' | 'sell';
  units: number;
  grossLamports: number;
  feeLamports: number;
  signature?: string | undefined;
}

export interface SyntheticWalletInput {
  id: string;
  events: SyntheticEventInput[];
  unresolvedReason?: string | undefined;
}

export interface AccountedEvent {
  elapsedSeconds: number;
  side: 'buy' | 'sell';
  units: string;
  grossLamports: string;
  feeLamports: string;
  netLamports: string;
  purchasedAfterLamports: string;
  proceedsAfterLamports: string;
  inventoryAfterUnits: string;
  signature: string;
  explorerUrl?: string | undefined;
}

export interface WalletAccounting {
  walletId: string;
  purchasedLamports: string;
  proceedsLamports: string;
  inventoryUnits: string;
  netProfitLamports: string;
  recoveryMultiple: string | null;
  state: WalletState;
  unresolvedReason?: string | undefined;
  firstRecoverySecond?: number | undefined;
  lastStateChangeSecond?: number | undefined;
  events: AccountedEvent[];
}

export interface EntryGroupSummary {
  key: 'first-30s' | 'next-270s' | 'remaining-1500s';
  label: string;
  startSeconds: number;
  endSeconds: number;
  count: number;
  percentage: number | null;
  emptyLabel: string | null;
}

export interface ObservedBuyerTrade {
  owner: string;
  signature: string;
  mint: string;
  elapsedSeconds: number;
  slot?: number | undefined;
  transactionIndex?: number | undefined;
  tokenDeltaUnits: string;
  side: 'buy';
  pool?: string | undefined;
}

export interface DiscoveryMember {
  owner: string;
  rank: number;
  firstSignature: string;
  firstBuyElapsedSeconds: number;
  slot?: number | undefined;
  transactionIndex?: number | undefined;
}

export interface DiscoveryCoverage {
  status: 'complete' | 'partial';
  sampleDenominator: number;
  first100Claim: boolean;
  notes: string[];
}

export interface DiscoveryResult {
  members: DiscoveryMember[];
  coverage: DiscoveryCoverage;
  duplicatesRemoved: number;
}

export interface ReplaySnapshotWallet {
  walletId: string;
  state: WalletState;
  firstBuyElapsedSeconds: number;
  accounting: WalletAccounting;
}

export interface ReplaySnapshot {
  elapsedSeconds: number;
  effectiveCutoffSeconds: number;
  totalWallets: number;
  enteredCount: number;
  pendingCount: number;
  counts: StateCounts;
  totalStateCount: number;
  recoveredCount: number;
  unresolvedCount: number;
  wallets: ReplaySnapshotWallet[];
}

export interface TimelineEvent {
  eventId: string;
  walletId: string;
  elapsedSeconds: number;
  side: 'buy' | 'sell';
  units: string;
  netLamports: string;
  signature: string;
  stateAfter: WalletState;
}

export interface PricePoint {
  elapsedSeconds: number;
  multiple: number;
}

export interface MarketContext {
  synthetic: boolean;
  poolLabel: string;
  quoteCurrency: 'SOL';
  baselineMultiple: number;
  peakMultiple: number;
  peakElapsedSeconds: number;
  attribution: string;
  points: PricePoint[];
}

export interface WalletReportRow {
  walletId: string;
  rank: number;
  firstBuyElapsedSeconds: number | null;
  entryGroup: EntryGroupSummary['key'] | 'outside-discovery' | 'no-observed-buy';
  accounting: WalletAccounting;
  explanation: string;
}

export interface ReplayReport {
  reportId: string;
  caseId: string;
  sampleId: string;
  revision: number;
  methodVersion: string;
  generatedAt: string;
  cutoffSeconds: number;
  cutoffLabel: string;
  mint: string;
  sourceTime: string;
  verificationType: VerificationType;
  synthetic: boolean;
  sample: {
    size: number;
    membershipFingerprint: string;
    discoveryStatus: 'complete' | 'partial';
    first100Claim: boolean;
    definition: string;
  };
  coverage: {
    status: 'complete' | 'partial';
    evidenceLabels: string[];
    limitations: string[];
  };
  counts: StateCounts;
  recoveredCount: number;
  closedProfitCount: number;
  unresolvedCount: number;
  hundredXCount: number;
  entryGroups: EntryGroupSummary[];
  wallets: WalletReportRow[];
  timeline: TimelineEvent[];
  market: MarketContext;
  sources: Array<{ label: string; url: string; kind: 'attribution' | 'explorer' | 'method' }>;
  corrections: Array<{ revision: number; reason: string; url?: string | undefined }>;
}
