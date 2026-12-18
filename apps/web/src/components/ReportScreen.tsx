import { useCallback, useEffect, useMemo, useState } from 'react';
import { computeReplaySnapshot, type ReplayReport } from '@whogotout/core';
import { fetchReport } from '../lib/api';
import { formatElapsed, relatedReportId, walletsFromReport } from '../lib/format';
import type { Navigate } from '../lib/router';
import { AskBar } from './AskBar';
import { PriceChart } from './PriceChart';
import { ReplayControls } from './ReplayControls';
import { SharePage } from './SharePage';
import { WalletEvidence } from './WalletEvidence';
import { WalletGrid } from './WalletGrid';
import { WalletTable } from './WalletTable';

interface ReportScreenProps {
  reportId: string;
  share: boolean;
  navigate: Navigate;
}

export function ReportScreen({ reportId, share, navigate }: ReportScreenProps) {
  const [report, setReport] = useState<ReplayReport | null>(null);
  const [error, setError] = useState('');
  const [currentTime, setCurrentTime] = useState(0);
  const [playing, setPlaying] = useState(false);
  const [speed, setSpeed] = useState(1800);
  const [selectedWalletId, setSelectedWalletId] = useState('W001');

  useEffect(() => {
    let cancelled = false;
    setReport(null);
    setError('');
    setPlaying(false);
    fetchReport(reportId)
      .then((loaded) => {
        if (cancelled) return;
        setReport(loaded);
        setCurrentTime(0);
        setSelectedWalletId(loaded.wallets[0]?.walletId ?? 'W001');
      })
      .catch((cause) => {
        if (!cancelled) setError(cause instanceof Error ? cause.message : 'Unable to load report.');
      });
    return () => {
      cancelled = true;
    };
  }, [reportId]);

  const inputWallets = useMemo(() => (report ? walletsFromReport(report) : []), [report]);
  const snapshot = useMemo(
    () => (report ? computeReplaySnapshot(inputWallets, currentTime, report.cutoffSeconds) : null),
    [inputWallets, currentTime, report]
  );

  useEffect(() => {
    if (!playing || !report) return;
    const timer = window.setInterval(() => {
      setCurrentTime((time) => Math.min(report.cutoffSeconds, time + speed / 10));
    }, 100);
    return () => window.clearInterval(timer);
  }, [playing, report, speed]);

  useEffect(() => {
    if (report && currentTime >= report.cutoffSeconds) setPlaying(false);
  }, [currentTime, report]);

  // Ask answers only navigate: select a wallet, move the replay to the answer's checkpoint, show the evidence.
  const openWalletFromAsk = useCallback((walletId: string, atSeconds: number) => {
    setPlaying(false);
    setCurrentTime(atSeconds);
    setSelectedWalletId(walletId);
    window.requestAnimationFrame(() => {
      document.querySelector('[data-testid="wallet-evidence"]')?.scrollIntoView({ behavior: 'smooth', block: 'start' });
    });
  }, []);

  const openCheckpointFromAsk = useCallback(
    (checkpoint: '24h' | '7d') => navigate(`/reports/${relatedReportId(reportId, checkpoint)}`),
    [navigate, reportId]
  );

  if (error) {
    return (
      <main className="status-page">
        <h1>Replay unavailable</h1>
        <p>{error}</p>
        <button type="button" className="primary-action" onClick={() => navigate('/')}>Start again</button>
      </main>
    );
  }

  if (!report || !snapshot) {
    return (
      <main className="status-page" aria-live="polite">
        <p className="eyebrow">Loading immutable report</p>
        <h1>Reconstructing the money flow…</h1>
      </main>
    );
  }

  if (share) return <SharePage report={report} navigate={navigate} />;

  const scrub = (time: number) => setCurrentTime(Math.max(0, Math.min(report.cutoffSeconds, time)));
  const dayReportId = relatedReportId(report.reportId, '24h');
  const weekReportId = relatedReportId(report.reportId, '7d');
  const pendingNow = report.sample.size - snapshot.enteredCount;

  return (
    <main className="cinema-shell">
      {report.synthetic ? (
        <div className="synthetic-banner" data-testid="synthetic-banner" role="note">
          Synthetic rehearsal — every value is fixture-generated and no live wallet, market, or identity claim is being made.
        </div>
      ) : null}

      <section className="cinema-hero">
        <div className="report-title-block">
          <p className="eyebrow">Immutable replay · revision {report.revision}</p>
          <h1>Who got out after the call?</h1>
          <p>
            {report.recoveredCount} of {report.sample.size} observed wallets recovered their outlay by {report.cutoffLabel}. {report.unresolvedCount} outcomes remain unresolved.
          </p>
        </div>
        <div className="headline-stats" aria-label="Final report counts">
          <div className="stat-card accent-stat"><span data-testid="final-recovered-count">{report.recoveredCount}</span><small>recovered</small></div>
          <div className="stat-card"><span>{report.closedProfitCount}</span><small>closed above cost</small></div>
          <div className="stat-card"><span data-testid="final-unknown-count">{report.unresolvedCount}</span><small>unknown</small></div>
        </div>
      </section>

      <nav className="checkpoint-switch" aria-label="Compare report checkpoints">
        <span>Checkpoint</span>
        <button type="button" className={report.cutoffSeconds === 86_400 ? 'active' : ''} onClick={() => navigate(`/reports/${dayReportId}`)}>24h</button>
        <button type="button" className={report.cutoffSeconds === 604_800 ? 'active' : ''} onClick={() => navigate(`/reports/${weekReportId}`)}>7d</button>
        <button type="button" className="share-link-button" onClick={() => navigate(`/reports/${report.reportId}/share`)}>Share card</button>
      </nav>

      <div className="cinema-grid">
        <div className="cinema-main-column">
          <PriceChart report={report} currentTime={currentTime} />
          <ReplayControls
            currentTime={currentTime}
            maxTime={report.cutoffSeconds}
            playing={playing}
            speed={speed}
            onScrub={scrub}
            onTogglePlay={() => setPlaying((value) => !value)}
            onSpeedChange={setSpeed}
          />
          <section className="current-summary" aria-label="Current replay summary">
            <div><strong>{formatElapsed(currentTime)}</strong><span>after call</span></div>
            <div><strong>{snapshot.enteredCount}</strong><span>entered</span></div>
            <div><strong>{pendingNow}</strong><span>not entered</span></div>
            <div><strong>{snapshot.recoveredCount}</strong><span>recovered now</span></div>
            <div><strong>{snapshot.unresolvedCount}</strong><span>unknown now</span></div>
          </section>
          <AskBar report={report} onOpenWallet={openWalletFromAsk} onOpenCheckpoint={openCheckpointFromAsk} />
          <WalletGrid report={report} snapshot={snapshot} currentTime={currentTime} selectedWalletId={selectedWalletId} onSelect={setSelectedWalletId} />
          <WalletTable report={report} snapshot={snapshot} currentTime={currentTime} selectedWalletId={selectedWalletId} onSelect={setSelectedWalletId} />
        </div>
        <WalletEvidence report={report} snapshot={snapshot} walletId={selectedWalletId} currentTime={currentTime} />
      </div>
    </main>
  );
}
