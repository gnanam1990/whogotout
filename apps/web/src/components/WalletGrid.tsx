import type { ReplayReport, ReplaySnapshot, WalletState } from '@whogotout/core';
import { stateCodes, stateLabels } from '../lib/format';

interface WalletGridProps {
  report: ReplayReport;
  snapshot: ReplaySnapshot;
  currentTime: number;
  selectedWalletId: string;
  onSelect: (walletId: string) => void;
}

export function WalletGrid({ report, snapshot, currentTime, selectedWalletId, onSelect }: WalletGridProps) {
  const snapshotStates = new Map(snapshot.wallets.map((wallet) => [wallet.walletId, wallet]));
  return (
    <section className="wallet-canvas" aria-labelledby="wallet-grid-title">
      <div className="section-heading-row">
        <div>
          <p className="eyebrow">100 observed wallets</p>
          <h2 id="wallet-grid-title">Every dot keeps its meaning</h2>
        </div>
        <div className="legend" aria-label="Wallet state legend">
          {(Object.keys(stateLabels) as WalletState[]).map((state) => (
            <span key={state} className="legend-item"><i className={`legend-dot legend-${state}`} aria-hidden="true" />{stateLabels[state]}</span>
          ))}
          <span className="legend-item"><i className="legend-dot legend-pending" aria-hidden="true" />Not entered</span>
        </div>
      </div>
      <div className="wallet-grid" data-testid="wallet-grid" role="group" aria-label="Wallet state grid">
        {report.wallets.map((row) => {
          const entered = row.firstBuyElapsedSeconds !== null && currentTime >= row.firstBuyElapsedSeconds;
          const snap = snapshotStates.get(row.walletId);
          const state: WalletState | 'pending' = entered ? (snap?.state ?? 'unresolved') : 'pending';
          const selected = selectedWalletId === row.walletId;
          return (
            <button
              key={row.walletId}
              type="button"
              data-testid={`wallet-marker-${row.walletId}`}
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
    </section>
  );
}
