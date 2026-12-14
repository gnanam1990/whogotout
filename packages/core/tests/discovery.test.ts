import { describe, expect, it } from 'vitest';
import {
  selectObservedBuyers,
  summarizeEntryGroups,
  type ObservedBuyerTrade
} from '@whogotout/core';

function trade(owner: string, elapsedSeconds: number, signature = `sig-${owner}-${elapsedSeconds}`): ObservedBuyerTrade {
  return {
    owner,
    signature,
    mint: 'mint',
    elapsedSeconds,
    slot: 100 + elapsedSeconds,
    transactionIndex: elapsedSeconds % 10,
    tokenDeltaUnits: '100',
    side: 'buy'
  };
}

describe('buyer discovery', () => {
  it('T05 freezes the earliest 100 distinct owners while preserving repeat buys as economics', () => {
    const trades: ObservedBuyerTrade[] = [];
    for (let index = 0; index < 103; index += 1) {
      trades.push(trade(`owner-${index}`, index));
    }
    trades.push(trade('owner-0', 120, 'repeat-buy'));

    const result = selectObservedBuyers(trades, { windowSeconds: 1_800, maxOwners: 100 });

    expect(result.members).toHaveLength(100);
    expect(result.members[0]?.owner).toBe('owner-0');
    expect(result.members.at(-1)?.owner).toBe('owner-99');
    expect(result.members.some((member) => member.owner === 'owner-100')).toBe(false);
    expect(new Set(result.members.map((member) => member.owner)).size).toBe(100);
  });

  it('T06 keeps a nine-wallet denominator when only nine buyers exist', () => {
    const result = selectObservedBuyers(
      Array.from({ length: 9 }, (_, index) => trade(`owner-${index}`, index * 10)),
      { windowSeconds: 1_800, maxOwners: 100 }
    );

    expect(result.members).toHaveLength(9);
    expect(result.coverage.sampleDenominator).toBe(9);
  });

  it('T07 assigns fixed entry groups and excludes the 1800-second boundary', () => {
    const times = [0, 29, 30, 299, 300, 1_799, 1_800];
    const result = selectObservedBuyers(
      times.map((seconds, index) => trade(`owner-${index}`, seconds)),
      { windowSeconds: 1_800, maxOwners: 100 }
    );

    expect(result.members).toHaveLength(6);
    expect(result.members.some((member) => member.firstBuyElapsedSeconds === 1_800)).toBe(false);

    const groups = summarizeEntryGroups(result.members.map((member) => member.firstBuyElapsedSeconds));
    expect(groups.map((group) => group.count)).toEqual([2, 2, 2]);
  });

  it('T08 suppresses definitive first-100 wording when ordering evidence is incomplete', () => {
    const unordered = trade('owner-boundary', 5);
    const result = selectObservedBuyers(
      [
        { ...unordered, slot: undefined },
        ...Array.from({ length: 99 }, (_, index) => trade(`owner-${index}`, 10 + index))
      ],
      { windowSeconds: 1_800, maxOwners: 100 }
    );

    expect(result.coverage.status).toBe('partial');
    expect(result.coverage.first100Claim).toBe(false);
    expect(result.coverage.notes.join(' ')).toMatch(/ordering/i);
  });

  it('T09 reports partial coverage for missing pages or repeated provider cursors', () => {
    const missing = selectObservedBuyers([trade('owner-1', 1)], {
      windowSeconds: 1_800,
      maxOwners: 100,
      scan: { missingPages: 1 }
    });
    expect(missing.coverage.status).toBe('partial');
    expect(missing.coverage.notes.join(' ')).toMatch(/missing page/i);

    const repeated = selectObservedBuyers([trade('owner-1', 1)], {
      windowSeconds: 1_800,
      maxOwners: 100,
      scan: { repeatedCursor: true }
    });
    expect(repeated.coverage.status).toBe('partial');
    expect(repeated.coverage.notes.join(' ')).toMatch(/repeated cursor/i);
  });

  it('T10 deduplicates adjacent inclusive provider windows without changing rank', () => {
    const duplicate = trade('owner-1', 30, 'shared-signature');
    const result = selectObservedBuyers(
      [
        trade('owner-0', 1),
        duplicate,
        { ...duplicate },
        trade('owner-2', 31)
      ],
      { windowSeconds: 1_800, maxOwners: 100 }
    );

    expect(result.duplicatesRemoved).toBe(1);
    expect(result.members.map((member) => member.owner)).toEqual(['owner-0', 'owner-1', 'owner-2']);
    expect(result.members[1]?.rank).toBe(2);
  });
});
