import {
  accountSyntheticWallet,
  countWalletStates,
  emptyStateCounts,
  formatLamportsAsSol,
  qualifiesHundredX
} from './accounting.js';
import { entryGroupForDelay, summarizeEntryGroups } from './discovery.js';
import type {
  ReplayReport,
  ReplaySnapshot,
  ReplaySnapshotWallet,
  SyntheticWalletInput,
  TimelineEvent,
  VerificationType,
  WalletAccounting,
  WalletReportRow
} from './types.js';

export const METHOD_VERSION = 'whogotout-core/1';

export interface BuildReplayReportInput {
  caseId: string;
  sampleId: string;
  reportId: string;
  revision: number;
  cutoffSeconds: number;
  cutoffLabel: string;
  mint: string;
  sourceTime: string;
  verificationType: VerificationType;
  wallets: SyntheticWalletInput[];
  generatedAt?: string | undefined;
}

export function firstBuyElapsedSeconds(wallet: SyntheticWalletInput): number | null {
  const firstBuy = wallet.events.find((event) => event.side === 'buy');
  return firstBuy?.elapsedSeconds ?? null;
}

export function stableFingerprint(values: readonly string[]): string {
  let hash = 0x811c9dc5;
  const input = values.join('\n');
  for (let index = 0; index < input.length; index += 1) {
    hash ^= input.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
}

export function explainWalletAccounting(accounting: WalletAccounting): string {
  const spent = formatLamportsAsSol(accounting.purchasedLamports);
  const returned = formatLamportsAsSol(accounting.proceedsLamports);
  if (accounting.state === 'unresolved') {
    return `Outcome unresolved: ${accounting.unresolvedReason ?? 'evidence cannot be reconciled'}.`;
  }
  if (BigInt(accounting.inventoryUnits) > 0n) {
    return `Sales have returned ${returned} of ${spent} spent. ${accounting.inventoryUnits} units remain.`;
  }
  return `Sales have returned ${returned} of ${spent} spent. The position is closed.`;
}

export function computeReplaySnapshot(
  wallets: readonly SyntheticWalletInput[],
  elapsedSeconds: number,
  cutoffSeconds: number
): ReplaySnapshot {
  const effectiveCutoffSeconds = Math.min(Math.max(0, elapsedSeconds), cutoffSeconds);
  const snapshotWallets: ReplaySnapshotWallet[] = [];

  for (const wallet of wallets) {
    const firstBuy = firstBuyElapsedSeconds(wallet);
    if (firstBuy === null || firstBuy > effectiveCutoffSeconds) continue;
    const accounting = accountSyntheticWallet(wallet, effectiveCutoffSeconds);
    snapshotWallets.push({
      walletId: wallet.id,
      state: accounting.state,
      firstBuyElapsedSeconds: firstBuy,
      accounting
    });
  }

  const counts = countWalletStates(snapshotWallets);
  const totalStateCount = Object.values(counts).reduce((sum, count) => sum + count, 0);
  return {
    elapsedSeconds,
    effectiveCutoffSeconds,
    totalWallets: wallets.length,
    enteredCount: snapshotWallets.length,
    pendingCount: wallets.length - snapshotWallets.length,
    counts,
    totalStateCount,
    recoveredCount: counts.closed_profit + counts.closed_even + counts.open_recovered,
    unresolvedCount: counts.unresolved,
    wallets: snapshotWallets
  };
}

function stateAfterEvent(wallet: SyntheticWalletInput, elapsedSeconds: number) {
  return accountSyntheticWallet(wallet, elapsedSeconds).state;
}

function buildTimeline(rows: readonly WalletReportRow[], inputWallets: readonly SyntheticWalletInput[]): TimelineEvent[] {
  const inputById = new Map(inputWallets.map((wallet) => [wallet.id, wallet]));
  return rows
    .flatMap((row) =>
      row.accounting.events.map((event) => ({
        eventId: `${row.walletId}:${event.signature}:${event.elapsedSeconds}`,
        walletId: row.walletId,
        elapsedSeconds: event.elapsedSeconds,
        side: event.side,
        units: event.units,
        netLamports: event.netLamports,
        signature: event.signature,
        stateAfter: stateAfterEvent(inputById.get(row.walletId)!, event.elapsedSeconds)
      }))
    )
    .sort((left, right) => {
      if (left.elapsedSeconds !== right.elapsedSeconds) return left.elapsedSeconds - right.elapsedSeconds;
      return left.eventId.localeCompare(right.eventId);
    });
}

function syntheticMarketContext(cutoffSeconds: number) {
  const keyframes = [
    { elapsedSeconds: 0, multiple: 1 },
    { elapsedSeconds: 600, multiple: 2.2 },
    { elapsedSeconds: 1_800, multiple: 12 },
    { elapsedSeconds: 3_600, multiple: 100 },
    { elapsedSeconds: 7_200, multiple: 35 },
    { elapsedSeconds: 86_400, multiple: 18 },
    { elapsedSeconds: 259_200, multiple: 9 },
    { elapsedSeconds: 604_800, multiple: 6 }
  ].filter((point) => point.elapsedSeconds <= cutoffSeconds);

  if (!keyframes.some((point) => point.elapsedSeconds === cutoffSeconds)) {
    keyframes.push({ elapsedSeconds: cutoffSeconds, multiple: keyframes.at(-1)?.multiple ?? 1 });
  }

  return {
    synthetic: true,
    poolLabel: 'Synthetic rehearsal pool',
    quoteCurrency: 'SOL' as const,
    baselineMultiple: 1,
    peakMultiple: 100,
    peakElapsedSeconds: 3_600,
    attribution: 'Synthetic rehearsal chart. Live market views must display CoinGecko attribution.',
    points: keyframes
  };
}

export function buildReplayReport(input: BuildReplayReportInput): ReplayReport {
  const rows: WalletReportRow[] = input.wallets.map((wallet, index) => {
    const accounting = accountSyntheticWallet(wallet, input.cutoffSeconds);
    const firstBuy = firstBuyElapsedSeconds(wallet);
    return {
      walletId: wallet.id,
      rank: index + 1,
      firstBuyElapsedSeconds: firstBuy,
      entryGroup: entryGroupForDelay(firstBuy),
      accounting,
      explanation: explainWalletAccounting(accounting)
    };
  });

  const accountingRows = rows.map((row) => row.accounting);
  const counts = countWalletStates(accountingRows);
  const firstBuys = rows
    .map((row) => row.firstBuyElapsedSeconds)
    .filter((value): value is number => value !== null);
  const hundredXCount = accountingRows.filter((accounting) =>
    qualifiesHundredX(BigInt(accounting.purchasedLamports), BigInt(accounting.proceedsLamports))
  ).length;

  return {
    reportId: input.reportId,
    caseId: input.caseId,
    sampleId: input.sampleId,
    revision: input.revision,
    methodVersion: METHOD_VERSION,
    generatedAt: input.generatedAt ?? new Date().toISOString(),
    cutoffSeconds: input.cutoffSeconds,
    cutoffLabel: input.cutoffLabel,
    mint: input.mint,
    sourceTime: input.sourceTime,
    verificationType: input.verificationType,
    synthetic: true,
    sample: {
      size: input.wallets.length,
      membershipFingerprint: stableFingerprint(input.wallets.map((wallet) => wallet.id)),
      discoveryStatus: 'complete',
      first100Claim: input.wallets.length === 100,
      definition: 'Up to 100 distinct observed buyer owners in the first 30 minutes; synthetic rehearsal membership is fixed.'
    },
    coverage: {
      status: 'complete',
      evidenceLabels: [
        'Synthetic rehearsal data; not live CoinGecko or Solana evidence',
        'CoinGecko attribution required wherever live market data appears'
      ],
      limitations: [
        'This fixture supplies no real token, chart, social post, or transaction signature.',
        'Unresolved wallets remain in the denominator and are never converted into inferred losses.'
      ]
    },
    counts,
    recoveredCount: counts.closed_profit + counts.closed_even + counts.open_recovered,
    closedProfitCount: counts.closed_profit,
    unresolvedCount: counts.unresolved,
    hundredXCount,
    entryGroups: summarizeEntryGroups(firstBuys),
    wallets: rows,
    timeline: buildTimeline(rows, input.wallets),
    market: syntheticMarketContext(input.cutoffSeconds),
    sources: [
      {
        label: 'CoinGecko attribution guide',
        url: 'https://brand.coingecko.com/',
        kind: 'attribution'
      },
      {
        label: 'Solana transaction evidence model',
        url: 'https://solana.com/docs/rpc/http/gettransaction',
        kind: 'method'
      }
    ],
    corrections: []
  };
}

export function emptyReportCounts() {
  return emptyStateCounts();
}
