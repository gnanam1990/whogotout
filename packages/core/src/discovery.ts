import type {
  DiscoveryMember,
  DiscoveryResult,
  EntryGroupSummary,
  ObservedBuyerTrade
} from './types.js';

export interface DiscoveryOptions {
  windowSeconds: number;
  maxOwners: number;
  scan?:
    | {
        missingPages?: number | undefined;
        repeatedCursor?: boolean | undefined;
        venuesCovered?: string[] | undefined;
      }
    | undefined;
}

function orderingKey(trade: ObservedBuyerTrade): string {
  return [
    trade.elapsedSeconds,
    trade.slot ?? Number.MAX_SAFE_INTEGER,
    trade.transactionIndex ?? Number.MAX_SAFE_INTEGER,
    trade.signature,
    trade.owner
  ].join(':');
}

function compareTrades(left: ObservedBuyerTrade, right: ObservedBuyerTrade): number {
  if (left.elapsedSeconds !== right.elapsedSeconds) return left.elapsedSeconds - right.elapsedSeconds;
  if ((left.slot ?? -1) !== (right.slot ?? -1)) return (left.slot ?? -1) - (right.slot ?? -1);
  if ((left.transactionIndex ?? -1) !== (right.transactionIndex ?? -1)) {
    return (left.transactionIndex ?? -1) - (right.transactionIndex ?? -1);
  }
  if (left.signature !== right.signature) return left.signature.localeCompare(right.signature);
  return left.owner.localeCompare(right.owner);
}

function economicEventKey(trade: ObservedBuyerTrade): string {
  return [trade.signature, trade.owner, trade.mint, trade.side].join(':');
}

export function selectObservedBuyers(
  trades: readonly ObservedBuyerTrade[],
  options: DiscoveryOptions
): DiscoveryResult {
  const notes: string[] = [];
  const seenEvents = new Set<string>();
  let duplicatesRemoved = 0;
  const uniqueTrades: ObservedBuyerTrade[] = [];

  for (const trade of trades) {
    const key = economicEventKey(trade);
    if (seenEvents.has(key)) {
      duplicatesRemoved += 1;
      continue;
    }
    seenEvents.add(key);
    uniqueTrades.push(trade);
  }

  const inWindow = uniqueTrades
    .filter((trade) => trade.elapsedSeconds >= 0 && trade.elapsedSeconds < options.windowSeconds)
    .sort(compareTrades);

  if (inWindow.some((trade) => trade.slot === undefined || trade.transactionIndex === undefined)) {
    notes.push('Ordering evidence is incomplete for at least one trade; definitive first-100 wording is withheld.');
  }
  if ((options.scan?.missingPages ?? 0) > 0) {
    notes.push(`Missing page count: ${options.scan?.missingPages}. Discovery is partial.`);
  }
  if (options.scan?.repeatedCursor) {
    notes.push('Repeated cursor detected. Discovery stopped safely and is partial.');
  }

  const firstByOwner = new Map<string, ObservedBuyerTrade>();
  for (const trade of inWindow) {
    if (!firstByOwner.has(trade.owner)) {
      firstByOwner.set(trade.owner, trade);
    }
  }

  const orderedOwners = [...firstByOwner.values()].sort(compareTrades);
  if (orderedOwners.length > options.maxOwners) {
    const lastIncluded = orderedOwners[options.maxOwners - 1];
    const firstExcluded = orderedOwners[options.maxOwners];
    if (lastIncluded && firstExcluded && orderingKey(lastIncluded) === orderingKey(firstExcluded)) {
      notes.push('The final sample place is ambiguous because ordering keys tie at the boundary.');
    }
  }

  const members: DiscoveryMember[] = orderedOwners.slice(0, options.maxOwners).map((trade, index) => ({
    owner: trade.owner,
    rank: index + 1,
    firstSignature: trade.signature,
    firstBuyElapsedSeconds: trade.elapsedSeconds,
    ...(trade.slot !== undefined ? { slot: trade.slot } : {}),
    ...(trade.transactionIndex !== undefined ? { transactionIndex: trade.transactionIndex } : {})
  }));

  const partial = notes.length > 0;
  return {
    members,
    duplicatesRemoved,
    coverage: {
      status: partial ? 'partial' : 'complete',
      sampleDenominator: members.length,
      first100Claim: !partial && members.length === options.maxOwners,
      notes
    }
  };
}

const ENTRY_GROUP_DEFS = [
  {
    key: 'first-30s',
    label: 'First 30 seconds',
    startSeconds: 0,
    endSeconds: 30
  },
  {
    key: 'next-270s',
    label: '30 seconds to 5 minutes',
    startSeconds: 30,
    endSeconds: 300
  },
  {
    key: 'remaining-1500s',
    label: '5 to 30 minutes',
    startSeconds: 300,
    endSeconds: 1_800
  }
] as const;

export function summarizeEntryGroups(firstBuyDelays: readonly number[]): EntryGroupSummary[] {
  const inWindow = firstBuyDelays.filter((delay) => delay >= 0 && delay < 1_800);
  const total = inWindow.length;
  return ENTRY_GROUP_DEFS.map((definition) => {
    const count = inWindow.filter(
      (delay) => delay >= definition.startSeconds && delay < definition.endSeconds
    ).length;
    return {
      ...definition,
      count,
      percentage: count === 0 || total === 0 ? null : (count / total) * 100,
      emptyLabel: count === 0 ? 'No observed buyers' : null
    };
  });
}

export function entryGroupForDelay(delaySeconds: number | null): EntryGroupSummary['key'] | 'outside-discovery' | 'no-observed-buy' {
  if (delaySeconds === null) return 'no-observed-buy';
  const group = ENTRY_GROUP_DEFS.find(
    (definition) => delaySeconds >= definition.startSeconds && delaySeconds < definition.endSeconds
  );
  return group?.key ?? 'outside-discovery';
}
