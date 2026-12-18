import type { ReplayReport, ReplaySnapshot, WalletState } from '@whogotout/core';
import { scoped, stateCodes, stateLabels } from '../lib/format';

interface WalletGridProps {
  report: ReplayReport;
  snapshot: ReplaySnapshot;
  currentTime: number;
  selectedWalletId: string;
  onSelect: (walletId: string) => void;
  /** Prefix for ids and test ids when the grid is shown a second time. */
  scope?: string;
}

export function WalletGrid({ report, snapshot, currentTime, selectedWalletId, onSelect, scope }: WalletGridProps) {
  const snapshotStates = new Map(snapshot.wallets.map((wallet) => [wallet.walletId, wallet]));
  const titleId = scoped('wallet-grid-title', scope);
  return (
    <section className="panel wallet-canvas" aria-labelledby={titleId}>
      <div className="panel-heading">
        <p className="overline">{report.wallets.length} observed wallets · one cell each</p>
        <h2 id={titleId}>Every dot keeps its meaning</h2>
      </div>
      <ul className="legend" aria-label="Wallet state legend">
        {(Object.keys(stateLabels) as WalletState[]).map((state) => (
          <li key={state} className="legend-item">
            <i className={`legend-swatch run-${state}`} aria-hidden="true">{stateCodes[state]}</i>
            {stateLabels[state]}
          </li>
        ))}
        <li className="legend-item">
          <i className="legend-swatch run-pending" aria-hidden="true">·</i>
          Not entered
        </li>
      </ul>
      <div className="wallet-grid" data-testid={scoped('wallet-grid', scope)} role="group" aria-label="Wallet state grid">
        {report.wallets.map((row) => {
          const entered = row.firstBuyElapsedSeconds !== null && currentTime >= row.firstBuyElapsedSeconds;
          const snap = snapshotStates.get(row.walletId);
          const state: WalletState | 'pending' = entered ? (snap?.state ?? 'unresolved') : 'pending';
          const selected = selectedWalletId === row.walletId;
          return (
            <button
              key={row.walletId}
              type="button"
              data-testid={scoped(`wallet-marker-${row.walletId}`, scope)}
              data-state={state}
              className={`wallet-dot wallet-${state}${selected ? ' selected' : ''}`}
              aria-label={`${row.walletId}: ${state === 'pending' ? 'not entered yet' : stateLabels[state]}`}
              aria-pressed={selected}
              title={`${row.walletId} — ${state === 'pending' ? 'not entered yet' : stateLabels[state]}`}
              onClick={() => onSelect(row.walletId)}
            >
              <span aria-hidden="true">{state === 'pending' ? '·' : stateCodes[state]}</span>
            </button>
          );
        })}
      </div>
      <p className="panel-note">Select a cell to open that wallet’s receipt. The accounting table holds the same rows.</p>
    </section>
  );
}
