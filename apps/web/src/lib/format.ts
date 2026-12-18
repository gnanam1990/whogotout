import {
  formatLamportsAsSol,
  type ReplayReport,
  type SyntheticWalletInput,
  type WalletState
} from '@whogotout/core';

export const stateLabels: Record<WalletState, string> = {
  closed_profit: 'Closed above cost',
  closed_even: 'Closed at cost',
  closed_loss: 'Closed below cost',
  open_recovered: 'Open, cost recovered',
  open_outstanding: 'Open, cost outstanding',
  unresolved: 'Unresolved'
};

export const stateCodes: Record<WalletState, string> = {
  closed_profit: 'CP',
  closed_even: 'CE',
  closed_loss: 'CL',
  open_recovered: 'OR',
  open_outstanding: 'OO',
  unresolved: '?'
};

export function formatSol(lamports: string): string {
  return formatLamportsAsSol(lamports);
}

export function formatElapsed(seconds: number): string {
  const safeSeconds = Math.max(0, Math.floor(seconds));
  const hours = Math.floor(safeSeconds / 3600);
  const minutes = Math.floor((safeSeconds % 3600) / 60);
  const remainder = safeSeconds % 60;
  return `${hours}:${minutes.toString().padStart(2, '0')}:${remainder.toString().padStart(2, '0')}`;
}

export function walletsFromReport(report: ReplayReport): SyntheticWalletInput[] {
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

export function relatedReportId(reportId: string, target: '24h' | '7d'): string {
  if (target === '24h') return reportId.replace('7d', '24h');
  return reportId.replace('24h', '7d');
}

/** Prefixes an element id or test id when a component is shown a second time, for example inside an Ask answer. */
export function scoped(base: string, scope?: string): string {
  return scope ? `${scope}-${base}` : base;
}

export function compactWalletId(walletId: string): string {
  return walletId.length > 10 ? `${walletId.slice(0, 4)}…${walletId.slice(-4)}` : walletId;
}

/** Middle-truncates a mint or address so it never widens a phone screen; the full value goes in a title. */
export function compactMint(mint: string): string {
  return mint.length > 14 ? `${mint.slice(0, 6)}…${mint.slice(-6)}` : mint;
}

/** An ISO timestamp as "YYYY-MM-DD HH:MM UTC", without locale or time-zone guessing. */
export function formatUtc(iso: string): string {
  const match = /^(\d{4}-\d{2}-\d{2})T(\d{2}:\d{2})/.exec(iso);
  return match ? `${match[1]} ${match[2]} UTC` : iso;
}
