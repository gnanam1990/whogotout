import { useState } from 'react';
import type { ReplayReport } from '@whogotout/core';
import type { Navigate } from '../lib/router';

export function SharePage({ report, navigate }: { report: ReplayReport; navigate: Navigate }) {
  const [copied, setCopied] = useState(false);
  const shareUrl = window.location.href;
  const copyLink = async () => {
    try {
      await navigator.clipboard.writeText(shareUrl);
      setCopied(true);
    } catch {
      window.prompt('Copy report link', shareUrl);
    }
  };

  return (
    <main className="share-shell">
      <button type="button" className="secondary-action small" onClick={() => navigate(`/reports/${report.reportId}`)}>← Back to replay</button>
      <section className="share-card" aria-labelledby="share-title">
        <p className="eyebrow">Shareable outcome card</p>
        <h1 id="share-title" data-testid="share-headline">
          {report.recoveredCount} of {report.sample.size} observed wallets recovered their outlay within {report.cutoffLabel}; {report.unresolvedCount} outcomes remain unresolved.
        </h1>
        <div className="share-stats" aria-label="Outcome summary">
          <div><strong>{report.recoveredCount}</strong><span>recovered</span></div>
          <div><strong>{report.closedProfitCount}</strong><span>closed above cost</span></div>
          <div><strong>{report.unresolvedCount}</strong><span>unknown</span></div>
        </div>
        <p className="share-warning">This denominator covers observed buyer wallets in the documented discovery window. It must never imply that a wallet is a unique person.</p>
        <button type="button" className="primary-action" onClick={copyLink}>{copied ? 'Link copied' : 'Copy share link'}</button>
      </section>

      <section className="share-details">
        <div className="detail-card">
          <h2>Entry-group comparison</h2>
          <table>
            <thead><tr><th>Entry group</th><th>Recovered</th><th>Share</th></tr></thead>
            <tbody>
              {report.entryGroups.map((group) => (
                <tr key={group.key}>
                  <td>{group.label}</td>
                  <td>{group.count}</td>
                  <td>{group.percentage === null ? (group.emptyLabel ?? 'N/A') : `${group.percentage.toFixed(1)}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="detail-card">
          <h2>Method and limitations</h2>
          <p data-testid="method-version">Method version: {report.methodVersion}</p>
          <ul>
            {report.coverage.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
          </ul>
          <p>Verification type: {report.verificationType === 'manual' ? 'Manual timestamp' : 'Verified source timestamp'}</p>
        </div>
        <div className="detail-card" data-testid="correction-history">
          <h2>Corrections</h2>
          {report.corrections.length === 0 ? <p>No corrections for this immutable revision.</p> : (
            <ul>{report.corrections.map((correction) => <li key={correction.revision}>Revision {correction.revision}: {correction.reason}</li>)}</ul>
          )}
        </div>
        <div className="detail-card">
          <h2>Data attribution</h2>
          <p>{report.market.attribution}</p>
          <p>CoinGecko attribution is required for live market data views. This fixture does not claim live market coverage.</p>
        </div>
      </section>
    </main>
  );
}
