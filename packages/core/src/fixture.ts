import { demoFixture } from './generated/demoFixture.js';
import type { SyntheticEventInput, SyntheticWalletInput } from './types.js';

export { demoFixture } from './generated/demoFixture.js';

export const DEMO_CASE_ID = 'case-synthetic-rehearsal-v1';
export const DEMO_SAMPLE_ID = 'sample-synthetic-rehearsal-v1';
export const DEMO_MINT = '11111111111111111111111111111111';
export const DEMO_SOURCE_TIME = '2026-12-01T00:00:00.000Z';

type GeneratedWallet = (typeof demoFixture.wallets)[number];
type GeneratedEvent = GeneratedWallet['events'][number];

function normalizeEvent(event: GeneratedEvent, walletId: string, index: number): SyntheticEventInput {
  const [elapsedSeconds, side, units, grossLamports, feeLamports] = event;
  return {
    elapsedSeconds,
    side,
    units,
    grossLamports,
    feeLamports,
    signature: `synthetic-${walletId}-${index + 1}`
  };
}

export function normalizeDemoFixture(fixture: typeof demoFixture = demoFixture): SyntheticWalletInput[] {
  return fixture.wallets.map((wallet) => {
    const unresolvedReason = 'unresolved_reason' in wallet ? wallet.unresolved_reason : undefined;
    return {
      id: wallet.id,
      events: wallet.events.map((event, index) => normalizeEvent(event, wallet.id, index)),
      ...(unresolvedReason ? { unresolvedReason } : {})
    };
  });
}
