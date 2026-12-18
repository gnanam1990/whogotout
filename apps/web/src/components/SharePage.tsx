import { useState } from 'react';
import type { ReplayReport } from '@whogotout/core';
import type { Navigate } from '../lib/router';
import { ExitTally } from './ExitTally';
import { IconArrowLeft, IconCopy, IconReplay } from './Icons';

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
      <button type="button" className="secondary-action small back-link" onClick={() => navigate(`/reports/${report.reportId}`)}>
        <IconArrowLeft size={16} />Back to replay
      </button>
      <section className="verdict-hero share-card" aria-labelledby="share-title">
        <div className="hero-topline">
          <p className="overline">Shareable outcome card · {report.cutoffLabel} checkpoint</p>
          {report.synthetic ? <span className="pill pill-hero"><IconReplay size={14} />Synthetic</span> : null}
        </div>
        <h1 id="share-title" data-testid="share-headline">
          <span className="hero-figure">{report.recoveredCount}</span> of {report.sample.size} observed wallets recovered their outlay within {report.cutoffLabel}; {report.unresolvedCount} outcomes remain unresolved.
        </h1>
        <ExitTally counts={report.counts} total={report.sample.size} tone="hero" label={`Outcomes within ${report.cutoffLabel}`} />
        <div className="share-footer">
          <p className="share-warning">This denominator covers observed buyer wallets in the documented discovery window. It must never imply that a wallet is a unique person.</p>
          <button type="button" className="primary-action" onClick={copyLink}>
            <IconCopy size={16} />{copied ? 'Link copied' : 'Copy share link'}
          </button>
        </div>
      </section>

      <section className="stat-strip three" aria-label="Outcome summary">
        <div className="stat-card stat-key"><span className="stat-label">Recovered</span><span className="stat-value">{report.recoveredCount}</span><span className="stat-meta">of {report.sample.size} wallets</span></div>
        <div className="stat-card"><span className="stat-label">Closed above cost</span><span className="stat-value">{report.closedProfitCount}</span><span className="stat-meta">fully exited in profit</span></div>
        <div className="stat-card"><span className="stat-label">Unknown</span><span className="stat-value">{report.unresolvedCount}</span><span className="stat-meta">counted, not guessed</span></div>
      </section>

      <section className="share-details">
        <div className="panel detail-card">
          <h2>Entry-group comparison</h2>
          <table>
            <caption className="visually-hidden">Recovered wallets by entry group</caption>
            <thead><tr><th scope="col">Entry group</th><th scope="col" className="num">Recovered</th><th scope="col" className="num">Share</th></tr></thead>
            <tbody>
              {report.entryGroups.map((group) => (
                <tr key={group.key}>
                  <th scope="row">{group.label}</th>
                  <td className="num">{group.count}</td>
                  <td className="num">{group.percentage === null ? (group.emptyLabel ?? 'N/A') : `${group.percentage.toFixed(1)}%`}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <div className="panel detail-card">
          <h2>Method and limitations</h2>
          <p data-testid="method-version">Method version: <code>{report.methodVersion}</code></p>
          <ul>
            {report.coverage.limitations.map((limitation) => <li key={limitation}>{limitation}</li>)}
          </ul>
          <p>Verification type: {report.verificationType === 'manual' ? 'Manual timestamp' : 'Verified source timestamp'}</p>
        </div>
        <div className="panel detail-card" data-testid="correction-history">
          <h2>Corrections</h2>
          {report.corrections.length === 0 ? <p>No corrections for this immutable revision.</p> : (
            <ul>{report.corrections.map((correction) => <li key={correction.revision}>Revision {correction.revision}: {correction.reason}</li>)}</ul>
          )}
        </div>
        <div className="panel detail-card">
          <h2>Data attribution</h2>
          <p>{report.market.attribution}</p>
          <p>CoinGecko attribution is required for live market data views. This fixture does not claim live market coverage.</p>
        </div>
      </section>
    </main>
  );
}
