import type { ReplayReport, ReplaySnapshot } from '@whogotout/core';
import { compactWalletId, formatElapsed, formatSol, scoped } from '../lib/format';
import { StateBadge } from './StateBadge';

interface WalletTableProps {
  report: ReplayReport;
  snapshot: ReplaySnapshot;
  currentTime: number;
  selectedWalletId: string;
  onSelect: (walletId: string) => void;
  /** Prefix for ids and test ids when the table is shown a second time. */
  scope?: string;
}

export function WalletTable({ report, snapshot, currentTime, selectedWalletId, onSelect, scope }: WalletTableProps) {
  const snapshotRows = new Map(snapshot.wallets.map((wallet) => [wallet.walletId, wallet]));
  const totalsAgree = snapshot.enteredCount === snapshot.totalStateCount;
  const titleId = scoped('wallet-table-title', scope);

  return (
    <section className="table-panel" aria-labelledby={titleId}>
      <div className="section-heading-row">
        <div>
          <p className="eyebrow">Accessible replay table</p>
          <h2 id={titleId}>Same accounting, row by row</h2>
        </div>
        <div className="totals-audit" data-testid={scoped('state-total-check', scope)}>
          {totalsAgree ? 'Totals agree' : 'Totals mismatch'} · <span data-testid={scoped('current-state-total', scope)}>{snapshot.totalStateCount}</span> classified of <span data-testid={scoped('current-entered-count', scope)}>{snapshot.enteredCount}</span> entered
        </div>
      </div>
      <div className="table-scroll" tabIndex={0} aria-label="Scrollable wallet accounting table">
        <table>
          <thead>
            <tr>
              <th>Wallet</th>
              <th>Entry</th>
              <th>State now</th>
              <th>Spent</th>
              <th>Returned</th>
              <th>Inventory</th>
              <th>First recovery</th>
            </tr>
          </thead>
          <tbody>
            {report.wallets.map((row) => {
              const snap = snapshotRows.get(row.walletId);
              const entered = row.firstBuyElapsedSeconds !== null && currentTime >= row.firstBuyElapsedSeconds;
              const accounting = entered ? snap?.accounting : undefined;
              const selected = row.walletId === selectedWalletId;
              return (
                <tr key={row.walletId} className={selected ? 'selected-row' : ''} data-state={accounting?.state ?? 'pending'}>
                  <th scope="row">
                    <button type="button" className="wallet-link" onClick={() => onSelect(row.walletId)} aria-label={`Inspect ${row.walletId}`}>
                      {compactWalletId(row.walletId)}
                    </button>
                  </th>
                  <td>{row.firstBuyElapsedSeconds === null ? '—' : formatElapsed(row.firstBuyElapsedSeconds)}</td>
                  <td>{accounting ? <StateBadge state={accounting.state} /> : <StateBadge state="pending" />}</td>
                  <td>{accounting ? `${formatSol(accounting.purchasedLamports)}` : '—'}</td>
                  <td>{accounting ? `${formatSol(accounting.proceedsLamports)}` : '—'}</td>
                  <td>{accounting ? `${accounting.inventoryUnits} units` : '—'}</td>
                  <td>{accounting?.firstRecoverySecond !== undefined && accounting?.firstRecoverySecond !== null ? formatElapsed(accounting.firstRecoverySecond) : '—'}</td>
                </tr>
              );
            })}
          </tbody>
        </table>
      </div>
      <p className="table-note">States use exact integer lamport comparisons. Zero inventory does not imply cost recovery.</p>
    </section>
  );
}
