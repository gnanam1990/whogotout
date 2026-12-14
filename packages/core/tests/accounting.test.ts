import { describe, expect, it } from 'vitest';
import {
  accountSyntheticWallet,
  qualifiesHundredX,
  type SyntheticEventInput,
  type SyntheticWalletInput
} from '@whogotout/core';

const SOL = 1_000_000_000;

function event(
  elapsedSeconds: number,
  side: 'buy' | 'sell',
  units: number,
  grossLamports: number,
  feeLamports = 0
): SyntheticEventInput {
  return {
    elapsedSeconds,
    side,
    units,
    grossLamports,
    feeLamports,
    signature: `sig-${elapsedSeconds}-${side}`
  };
}

function wallet(events: SyntheticEventInput[], unresolvedReason?: string): SyntheticWalletInput {
  return {
    id: 'W-test',
    events,
    ...(unresolvedReason ? { unresolvedReason } : {})
  };
}

describe('synthetic wallet accounting', () => {
  it('T11 classifies a full exit above cost as closed_profit', () => {
    const result = accountSyntheticWallet(
      wallet([
        event(10, 'buy', 100, SOL, 0),
        event(20, 'sell', 100, 1_250_000_000, 0)
      ]),
      86_400
    );

    expect(result.state).toBe('closed_profit');
    expect(result.proceedsLamports).toBe('1250000000');
    expect(result.purchasedLamports).toBe('1000000000');
    expect(result.netProfitLamports).toBe('250000000');
  });

  it('T12 classifies a full exit exactly at cost as closed_even', () => {
    const result = accountSyntheticWallet(
      wallet([
        event(10, 'buy', 100, SOL, 0),
        event(20, 'sell', 100, SOL, 0)
      ]),
      86_400
    );

    expect(result.state).toBe('closed_even');
    expect(result.netProfitLamports).toBe('0');
  });

  it('T13 classifies a full exit one lamport below cost as closed_loss', () => {
    const result = accountSyntheticWallet(
      wallet([
        event(10, 'buy', 100, SOL, 0),
        event(20, 'sell', 100, SOL - 1, 0)
      ]),
      86_400
    );

    expect(result.state).toBe('closed_loss');
    expect(result.netProfitLamports).toBe('-1');
  });

  it('T14 keeps a partial sale below cost open_outstanding regardless of chart performance', () => {
    const result = accountSyntheticWallet(
      wallet([
        event(10, 'buy', 100, SOL, 0),
        event(20, 'sell', 50, 700_000_000, 0)
      ]),
      86_400
    );

    expect(result.state).toBe('open_outstanding');
    expect(result.inventoryUnits).toBe('50');
  });

  it('T15 classifies proceeds above cost with remaining inventory as open_recovered', () => {
    const result = accountSyntheticWallet(
      wallet([
        event(10, 'buy', 100, SOL, 0),
        event(20, 'sell', 50, 700_000_000, 0),
        event(30, 'sell', 30, 400_000_000, 0)
      ]),
      86_400
    );

    expect(result.state).toBe('open_recovered');
    expect(result.inventoryUnits).toBe('20');
    expect(result.firstRecoverySecond).toBe(30);
  });

  it('T16 preserves first recovery time when a later rebuy drops current recovery below cost', () => {
    const result = accountSyntheticWallet(
      wallet([
        event(10, 'buy', 100, SOL, 0),
        event(20, 'sell', 50, 700_000_000, 0),
        event(30, 'sell', 30, 400_000_000, 0),
        event(40, 'buy', 10, 500_000_000, 0)
      ]),
      86_400
    );

    expect(result.state).toBe('open_outstanding');
    expect(result.firstRecoverySecond).toBe(30);
  });

  it('T20 marks an unexplained transfer unresolved instead of inferring a closed loss', () => {
    const result = accountSyntheticWallet(
      wallet([event(10, 'buy', 100, SOL, 0)], 'Transfer away without attributable sale proceeds'),
      86_400
    );

    expect(result.state).toBe('unresolved');
    expect(result.unresolvedReason).toContain('Transfer away');
  });

  it('T22 qualifies 100x only at the exact integer threshold', () => {
    const cost = 1_000_000_001n;
    expect(qualifiesHundredX(cost, cost * 100n)).toBe(true);
    expect(qualifiesHundredX(cost, cost * 100n - 1n)).toBe(false);
  });

  it('T23 suppresses invalid accounting outcomes as unresolved', () => {
    const zeroOutlay = accountSyntheticWallet(
      {
        id: 'W-zero',
        events: []
      },
      86_400
    );
    expect(zeroOutlay.state).toBe('unresolved');
    expect(zeroOutlay.unresolvedReason).toMatch(/purchase outlay/i);

    const negativeInventory = accountSyntheticWallet(
      wallet([
        event(10, 'buy', 1, SOL, 0),
        event(20, 'sell', 2, SOL, 0)
      ]),
      86_400
    );
    expect(negativeInventory.state).toBe('unresolved');
    expect(negativeInventory.unresolvedReason).toMatch(/inventory/i);
  });

  it('T28 includes a sale exactly at the cutoff and excludes one a second later', () => {
    const events = [
      event(10, 'buy', 100, SOL, 0),
      event(86_400, 'sell', 50, 700_000_000, 0),
      event(86_401, 'sell', 50, 700_000_000, 0)
    ];

    const atCutoff = accountSyntheticWallet(wallet(events), 86_400);
    const afterCutoff = accountSyntheticWallet(wallet(events), 86_401);

    expect(atCutoff.proceedsLamports).toBe('700000000');
    expect(atCutoff.state).toBe('open_outstanding');
    expect(afterCutoff.proceedsLamports).toBe('1400000000');
    expect(afterCutoff.state).toBe('closed_profit');
  });

  it('rejects malformed event ordering instead of fabricating evidence', () => {
    expect(() =>
      accountSyntheticWallet(
        wallet([
          event(20, 'buy', 100, SOL, 0),
          event(10, 'sell', 100, SOL, 0)
        ]),
        86_400
      )
    ).toThrow(/order/i);
  });
});
