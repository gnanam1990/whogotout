import type {
  AccountedEvent,
  StateCounts,
  SyntheticWalletInput,
  WalletAccounting,
  WalletState
} from './types.js';
import { WALLET_STATES } from './types.js';

export const LAMPORTS_PER_SOL = 1_000_000_000n;

export class AccountingInputError extends Error {
  constructor(message: string) {
    super(message);
    this.name = 'AccountingInputError';
  }
}

function requireSafeInteger(value: number, field: string): void {
  if (!Number.isSafeInteger(value)) {
    throw new AccountingInputError(`${field} must be a safe integer`);
  }
}

function requireNonNegative(value: number, field: string): void {
  requireSafeInteger(value, field);
  if (value < 0) {
    throw new AccountingInputError(`${field} must not be negative`);
  }
}

function bigintFrom(value: number): bigint {
  return BigInt(value);
}

function formatUnits(value: bigint): string {
  return value.toString(10);
}

export function formatLamportsAsSol(value: string | bigint): string {
  const lamports = typeof value === 'bigint' ? value : BigInt(value);
  const negative = lamports < 0n;
  const absolute = negative ? -lamports : lamports;
  const whole = absolute / LAMPORTS_PER_SOL;
  const fraction = (absolute % LAMPORTS_PER_SOL).toString().padStart(9, '0');
  const trimmed = fraction.replace(/0+$/, '');
  const decimals = trimmed.length <= 2 ? trimmed.padEnd(2, '0') : trimmed;
  return `${negative ? '-' : ''}${whole.toString()}.${decimals} SOL`;
}

export function classifyAmounts(input: {
  purchasedLamports: bigint;
  proceedsLamports: bigint;
  inventoryUnits: bigint;
  unresolvedReason?: string | undefined;
}): WalletState {
  const { purchasedLamports, proceedsLamports, inventoryUnits, unresolvedReason } = input;
  if (unresolvedReason || purchasedLamports <= 0n || inventoryUnits < 0n) {
    return 'unresolved';
  }
  if (inventoryUnits === 0n) {
    if (proceedsLamports > purchasedLamports) return 'closed_profit';
    if (proceedsLamports === purchasedLamports) return 'closed_even';
    return 'closed_loss';
  }
  return proceedsLamports >= purchasedLamports ? 'open_recovered' : 'open_outstanding';
}

export function qualifiesHundredX(purchasedLamports: bigint, proceedsLamports: bigint): boolean {
  if (purchasedLamports <= 0n || proceedsLamports < 0n) return false;
  return proceedsLamports >= purchasedLamports * 100n;
}

function recoveryMultiple(purchased: bigint, proceeds: bigint): string | null {
  if (purchased <= 0n || proceeds < 0n) return null;
  const scale = 1_000_000n;
  const scaled = (proceeds * scale) / purchased;
  const whole = scaled / scale;
  const fraction = (scaled % scale).toString().padStart(6, '0').replace(/0+$/, '');
  return fraction ? `${whole}.${fraction}` : whole.toString();
}

function explorerUrlFor(signature: string): string | undefined {
  return /^[1-9A-HJ-NP-Za-km-z]{64,90}$/.test(signature)
    ? `https://solscan.io/tx/${signature}`
    : undefined;
}

export function accountSyntheticWallet(wallet: SyntheticWalletInput, cutoffSeconds: number): WalletAccounting {
  requireNonNegative(cutoffSeconds, 'cutoffSeconds');

  let purchased = 0n;
  let proceeds = 0n;
  let inventory = 0n;
  let previousElapsed = -1;
  let negativeInventory = false;
  let firstRecoverySecond: number | undefined;
  let lastStateChangeSecond: number | undefined;
  const events: AccountedEvent[] = [];

  for (const [index, event] of wallet.events.entries()) {
    requireNonNegative(event.elapsedSeconds, `events[${index}].elapsedSeconds`);
    requireNonNegative(event.grossLamports, `events[${index}].grossLamports`);
    requireNonNegative(event.feeLamports, `events[${index}].feeLamports`);
    requireSafeInteger(event.units, `events[${index}].units`);

    if (event.elapsedSeconds <= previousElapsed) {
      throw new AccountingInputError(`Events for ${wallet.id} are out of order`);
    }
    if (event.units <= 0) {
      throw new AccountingInputError(`Events for ${wallet.id} must have positive units`);
    }
    if (event.feeLamports > event.grossLamports) {
      throw new AccountingInputError(`Events for ${wallet.id} have fees above gross amount`);
    }
    previousElapsed = event.elapsedSeconds;

    if (event.elapsedSeconds > cutoffSeconds) {
      continue;
    }

    const gross = bigintFrom(event.grossLamports);
    const fee = bigintFrom(event.feeLamports);
    const units = bigintFrom(event.units);
    const net = event.side === 'buy' ? gross + fee : gross - fee;

    if (event.side === 'buy') {
      purchased += net;
      inventory += units;
    } else {
      proceeds += net;
      inventory -= units;
    }

    if (inventory < 0n) {
      negativeInventory = true;
    }
    if (firstRecoverySecond === undefined && purchased > 0n && proceeds >= purchased) {
      firstRecoverySecond = event.elapsedSeconds;
    }
    lastStateChangeSecond = event.elapsedSeconds;

    const signature = event.signature ?? `${wallet.id}-event-${index + 1}`;
    const explorerUrl = explorerUrlFor(signature);
    events.push({
      elapsedSeconds: event.elapsedSeconds,
      side: event.side,
      units: formatUnits(units),
      grossLamports: formatUnits(gross),
      feeLamports: formatUnits(fee),
      netLamports: formatUnits(net),
      purchasedAfterLamports: formatUnits(purchased),
      proceedsAfterLamports: formatUnits(proceeds),
      inventoryAfterUnits: formatUnits(inventory),
      signature,
      ...(explorerUrl ? { explorerUrl } : {})
    });
  }

  let unresolvedReason = wallet.unresolvedReason;
  if (purchased <= 0n) {
    unresolvedReason = unresolvedReason ?? 'Missing or zero purchase outlay';
  }
  if (negativeInventory || inventory < 0n) {
    unresolvedReason = unresolvedReason ?? 'Negative inventory reconciliation failure';
  }

  const state = classifyAmounts({
    purchasedLamports: purchased,
    proceedsLamports: proceeds,
    inventoryUnits: inventory,
    ...(unresolvedReason ? { unresolvedReason } : {})
  });

  return {
    walletId: wallet.id,
    purchasedLamports: formatUnits(purchased),
    proceedsLamports: formatUnits(proceeds),
    inventoryUnits: formatUnits(inventory),
    netProfitLamports: formatUnits(proceeds - purchased),
    recoveryMultiple: recoveryMultiple(purchased, proceeds),
    state,
    ...(unresolvedReason ? { unresolvedReason } : {}),
    ...(firstRecoverySecond !== undefined ? { firstRecoverySecond } : {}),
    ...(lastStateChangeSecond !== undefined ? { lastStateChangeSecond } : {}),
    events
  };
}

export function emptyStateCounts(): StateCounts {
  return Object.fromEntries(WALLET_STATES.map((state) => [state, 0])) as StateCounts;
}

export function countWalletStates(accounting: readonly Pick<WalletAccounting, 'state'>[]): StateCounts {
  const counts = emptyStateCounts();
  for (const wallet of accounting) {
    counts[wallet.state] += 1;
  }
  return counts;
}
