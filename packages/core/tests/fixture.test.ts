import { describe, expect, it } from 'vitest';
import {
  accountSyntheticWallet,
  countWalletStates,
  demoFixture,
  normalizeDemoFixture,
  type WalletState
} from '@whogotout/core';

describe('offline demo fixture', () => {
  const wallets = normalizeDemoFixture(demoFixture);

  it('contains 100 unique synthetic wallets', () => {
    expect(wallets).toHaveLength(100);
    expect(new Set(wallets.map((wallet) => wallet.id)).size).toBe(100);
    expect(wallets.every((wallet) => wallet.id.startsWith('W'))).toBe(true);
  });

  it('T29 reproduces the published 24-hour and seven-day checkpoints', () => {
    const expected: Array<{ seconds: number; recovered: number; closedProfit: number; unresolved: number; states: Record<WalletState, number> }> = [
      {
        seconds: 86_400,
        recovered: 22,
        closedProfit: 12,
        unresolved: 10,
        states: {
          closed_profit: 12,
          closed_even: 2,
          closed_loss: 36,
          open_recovered: 8,
          open_outstanding: 32,
          unresolved: 10
        }
      },
      {
        seconds: 604_800,
        recovered: 32,
        closedProfit: 22,
        unresolved: 10,
        states: {
          closed_profit: 22,
          closed_even: 2,
          closed_loss: 36,
          open_recovered: 8,
          open_outstanding: 22,
          unresolved: 10
        }
      }
    ];

    for (const checkpoint of expected) {
      const accounted = wallets.map((wallet) => accountSyntheticWallet(wallet, checkpoint.seconds));
      const counts = countWalletStates(accounted);
      const recovered = counts.closed_profit + counts.closed_even + counts.open_recovered;

      expect(counts).toEqual(checkpoint.states);
      expect(recovered).toBe(checkpoint.recovered);
      expect(counts.closed_profit).toBe(checkpoint.closedProfit);
      expect(counts.unresolved).toBe(checkpoint.unresolved);
    }
  });
});
