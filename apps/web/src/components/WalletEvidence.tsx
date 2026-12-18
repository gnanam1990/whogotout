import { explainWalletAccounting, type ReplayReport, type ReplaySnapshot } from '@whogotout/core';
import { formatElapsed, formatSol, scoped } from '../lib/format';
import { IconCopy } from './Icons';
import { StateBadge } from './StateBadge';

interface WalletEvidenceProps {
  report: ReplayReport;
  snapshot: ReplaySnapshot;
  walletId: string;
  currentTime: number;
  /** Prefix for ids and test ids when the panel is shown a second time. */
  scope?: string;
}

export function WalletEvidence({ report, snapshot, walletId, currentTime, scope }: WalletEvidenceProps) {
  const titleId = scoped('evidence-title', scope);
  const row = report.wallets.find((wallet) => wallet.walletId === walletId) ?? report.wallets[0];
  const snap = snapshot.wallets.find((wallet) => wallet.walletId === row?.walletId);
  const copyMint = async () => {
    try {
      await navigator.clipboard.writeText(report.mint);
    } catch {
      window.prompt('Copy token mint', report.mint);
    }
  };

  if (!row) return null;

  return (
    <aside className="panel evidence-panel" data-testid={scoped('wallet-evidence', scope)} aria-labelledby={titleId}>
      <div className="panel-heading with-aside">
        <div>
          <p className="overline">Wallet receipt</p>
          <h2 id={titleId} className="mono-title">{row.walletId}</h2>
        </div>
        {snap ? <StateBadge state={snap.state} /> : <StateBadge state="pending" />}
      </div>
      {snap ? (
        <>
          <p className="explanation">{explainWalletAccounting(snap.accounting)}</p>
          <dl className="evidence-metrics">
            <div><dt>Cumulative spent</dt><dd>{formatSol(snap.accounting.purchasedLamports)}</dd></div>
            <div><dt>Cumulative returned</dt><dd>{formatSol(snap.accounting.proceedsLamports)}</dd></div>
            <div><dt>Inventory</dt><dd>{snap.accounting.inventoryUnits} units</dd></div>
            <div><dt>Net profit</dt><dd>{formatSol(snap.accounting.netProfitLamports)}</dd></div>
            <div><dt>Recovery multiple</dt><dd>{snap.accounting.recoveryMultiple ?? 'Not recovered'}</dd></div>
            <div><dt>Last state change</dt><dd>{snap.accounting.lastStateChangeSecond !== undefined && snap.accounting.lastStateChangeSecond !== null ? formatElapsed(snap.accounting.lastStateChangeSecond) : '—'}</dd></div>
          </dl>
          <div className="evidence-actions">
            <button type="button" className="secondary-action small" onClick={copyMint}><IconCopy size={15} />Copy mint</button>
            <span className="evidence-time">Evidence through {formatElapsed(Math.min(currentTime, report.cutoffSeconds))}</span>
          </div>
          <h3 className="subhead">Included events</h3>
          <div className="table-scroll compact" tabIndex={0} aria-label={`Events for ${row.walletId}`}>
            <table data-testid={scoped('wallet-events-table', scope)}>
              <thead>
                <tr><th scope="col">Time</th><th scope="col">Side</th><th scope="col" className="num">Units</th><th scope="col" className="num">Net SOL</th><th scope="col">Evidence</th></tr>
              </thead>
              <tbody>
                {snap.accounting.events.map((event) => (
                  <tr key={`${event.signature}-${event.elapsedSeconds}`}>
                    <td>{formatElapsed(event.elapsedSeconds)}</td>
                    <td><span className={`side-tag side-${event.side}`}>{event.side}</span></td>
                    <td className="num">{event.units}</td>
                    <td className="num">{formatSol(event.netLamports)}</td>
                    <td>{event.explorerUrl ? <a href={event.explorerUrl} target="_blank" rel="noreferrer">Explorer</a> : <span className="synthetic-tag">Synthetic</span>}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </>
      ) : (
        <div className="empty-evidence">
          <p>This wallet has no observed buy at the current replay time. Its marker stays stable and pending instead of being silently removed.</p>
        </div>
      )}
    </aside>
  );
}
