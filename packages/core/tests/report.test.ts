import { describe, expect, it } from 'vitest';
import {
  accountSyntheticWallet,
  buildReplayReport,
  computeReplaySnapshot,
  demoFixture,
  normalizeDemoFixture,
  summarizeEntryGroups,
  type SyntheticWalletInput
} from '@whogotout/core';

function simpleWallet(): SyntheticWalletInput {
  return {
    id: 'W-simple',
    events: [
      {
        elapsedSeconds: 10,
        side: 'buy',
        units: 100,
        grossLamports: 1_000_000_000,
        feeLamports: 0,
        signature: 'buy-signature'
      },
      {
        elapsedSeconds: 20,
        side: 'sell',
        units: 100,
        grossLamports: 1_100_000_000,
        feeLamports: 0,
        signature: 'sale-signature'
      }
    ]
  };
}

describe('replay snapshots and immutable reports', () => {
  it('T24 keeps dot-grid counts and table counts aligned while scrubbing backward and forward', () => {
    const wallets = [simpleWallet()];

    const beforeEntry = computeReplaySnapshot(wallets, 5, 86_400);
    expect(beforeEntry.enteredCount).toBe(0);
    expect(beforeEntry.pendingCount).toBe(1);
    expect(beforeEntry.totalStateCount).toBe(0);

    const afterEntry = computeReplaySnapshot(wallets, 15, 86_400);
    expect(afterEntry.enteredCount).toBe(1);
    expect(afterEntry.counts.open_outstanding).toBe(1);
    expect(afterEntry.totalStateCount).toBe(afterEntry.enteredCount);

    const afterSale = computeReplaySnapshot(wallets, 25, 86_400);
    expect(afterSale.counts.closed_profit).toBe(1);
    expect(afterSale.totalStateCount).toBe(afterSale.enteredCount);

    const scrubbedBack = computeReplaySnapshot(wallets, 15, 86_400);
    expect(scrubbedBack.counts).toEqual(afterEntry.counts);
  });

  it('T26 preserves empty entry groups without misleading percentages', () => {
    const groups = summarizeEntryGroups([0, 10]);
    expect(groups).toHaveLength(3);
    expect(groups[0]?.count).toBe(2);
    expect(groups[1]?.count).toBe(0);
    expect(groups[2]?.count).toBe(0);
    expect(groups[1]?.emptyLabel).toBe('No observed buyers');
    expect(groups[1]?.percentage).toBeNull();
  });

  it('T27 publishes denominator, unknowns, cutoff, method, and evidence labels', () => {
    const wallets = normalizeDemoFixture(demoFixture);
    const report = buildReplayReport({
      caseId: 'case-demo',
      sampleId: 'sample-demo-v1',
      reportId: 'report-demo-24h-r1',
      revision: 1,
      cutoffSeconds: 86_400,
      cutoffLabel: '24 hours',
      mint: '11111111111111111111111111111111',
      sourceTime: '2026-12-01T00:00:00.000Z',
      verificationType: 'manual',
      wallets
    });

    expect(report.sample.size).toBe(100);
    expect(report.unresolvedCount).toBe(10);
    expect(report.cutoffSeconds).toBe(86_400);
    expect(report.methodVersion).toBe('whogotout-core/1');
    expect(report.coverage.evidenceLabels.join(' ')).toMatch(/synthetic/i);
    expect(report.verificationType).toBe('manual');
    expect(report.wallets).toHaveLength(100);
  });

  it('T29 keeps identical wallet membership across the 24-hour and seven-day reports', () => {
    const wallets = normalizeDemoFixture(demoFixture);
    const base = {
      caseId: 'case-demo',
      sampleId: 'sample-demo-v1',
      revision: 1,
      mint: '11111111111111111111111111111111',
      sourceTime: '2026-12-01T00:00:00.000Z',
      verificationType: 'manual' as const,
      wallets
    };
    const day = buildReplayReport({ ...base, reportId: 'report-demo-24h-r1', cutoffSeconds: 86_400, cutoffLabel: '24 hours' });
    const week = buildReplayReport({ ...base, reportId: 'report-demo-7d-r1', cutoffSeconds: 604_800, cutoffLabel: '7 days' });

    expect(day.wallets.map((wallet) => wallet.walletId)).toEqual(week.wallets.map((wallet) => wallet.walletId));
    expect(day.recoveredCount).toBe(22);
    expect(day.closedProfitCount).toBe(12);
    expect(week.recoveredCount).toBe(32);
    expect(week.closedProfitCount).toBe(22);
  });

  it('exposes wallet rows compatible with direct accounting evidence', () => {
    const wallets = normalizeDemoFixture(demoFixture);
    const report = buildReplayReport({
      caseId: 'case-demo',
      sampleId: 'sample-demo-v1',
      reportId: 'report-demo-7d-r1',
      revision: 1,
      cutoffSeconds: 604_800,
      cutoffLabel: '7 days',
      mint: '11111111111111111111111111111111',
      sourceTime: '2026-12-01T00:00:00.000Z',
      verificationType: 'manual',
      wallets
    });
    const w051Report = report.wallets.find((wallet) => wallet.walletId === 'W051');
    const w051Input = wallets.find((wallet) => wallet.id === 'W051');

    expect(w051Input).toBeDefined();
    expect(w051Report).toBeDefined();
    expect(w051Report?.accounting).toEqual(accountSyntheticWallet(w051Input!, 604_800));
    expect(w051Report?.explanation).toContain('Sales have returned');
  });
});
