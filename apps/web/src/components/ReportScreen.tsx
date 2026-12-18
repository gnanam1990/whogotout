import { useCallback, useEffect, useMemo, useState } from 'react';
import { computeReplaySnapshot, type ReplayReport } from '@whogotout/core';
import { fetchReport } from '../lib/api';
import { compactMint, formatElapsed, formatUtc, relatedReportId, walletsFromReport } from '../lib/format';
import type { Navigate } from '../lib/router';
import { AskBar } from './AskBar';
import { ExitTally } from './ExitTally';
import { IconAlert, IconReplay, IconShare } from './Icons';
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

/** Shaped like the report it replaces (hero, stat strip, chart beside dots), so nothing jumps. */
function ReportSkeleton() {
  return (
    <main className="report-shell" aria-busy="true" aria-live="polite" data-testid="report-loading">
      <p className="visually-hidden">Reconstructing the money flow…</p>
      <div className="skeleton skeleton-hero" />
      <div className="stat-strip">
        {[0, 1, 2, 3].map((key) => <div key={key} className="skeleton skeleton-stat" />)}
      </div>
      <div className="split-grid">
        <div className="skeleton skeleton-chart" />
        <div className="skeleton skeleton-side" />
      </div>
    </main>
  );
}

export function ReportScreen({ reportId, share, navigate }: ReportScreenProps) {
  const [report, setReport] = useState<ReplayReport | null>(null);
  const [error, setError] = useState('');
  const [attempt, setAttempt] = useState(0);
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
  }, [reportId, attempt]);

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
      const reduce = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
      document.querySelector('[data-testid="wallet-evidence"]')?.scrollIntoView({ behavior: reduce ? 'auto' : 'smooth', block: 'start' });
    });
  }, []);

  const openCheckpointFromAsk = useCallback(
    (checkpoint: '24h' | '7d') => navigate(`/reports/${relatedReportId(reportId, checkpoint)}`),
    [navigate, reportId]
  );

  if (error) {
    return (
      <main className="report-shell">
        <section className="status-card" role="alert">
          <span className="status-icon tone-negative"><IconAlert size={20} /></span>
          <div>
            <h1>Replay unavailable</h1>
            <p>{error}</p>
            <div className="button-row">
              <button type="button" className="primary-action" onClick={() => setAttempt((value) => value + 1)}>Retry</button>
              <button type="button" className="secondary-action" onClick={() => navigate('/')}>Start again</button>
            </div>
          </div>
        </section>
      </main>
    );
  }

  if (!report || !snapshot) return <ReportSkeleton />;

  if (share) return <SharePage report={report} navigate={navigate} />;

  const scrub = (time: number) => setCurrentTime(Math.max(0, Math.min(report.cutoffSeconds, time)));
  const dayReportId = relatedReportId(report.reportId, '24h');
  const weekReportId = relatedReportId(report.reportId, '7d');
  const pendingNow = report.sample.size - snapshot.enteredCount;
  const isDay = report.cutoffSeconds === 86_400;
  const isWeek = report.cutoffSeconds === 604_800;
  const stillBelow = report.counts.open_outstanding + report.counts.closed_loss;

  return (
    <main className="report-shell">
      <section className="verdict-hero" aria-labelledby="verdict-title">
        <div className="hero-topline">
          <p className="overline">Immutable replay · revision {report.revision} · {report.cutoffLabel} checkpoint</p>
          <div className="hero-pills">
            {report.synthetic ? <span className="pill pill-hero"><IconReplay size={14} />Synthetic</span> : null}
            <span className="pill pill-hero">{report.verificationType === 'manual' ? 'Manual timestamp' : 'Verified timestamp'}</span>
          </div>
        </div>
        <div className="hero-body">
          <div className="hero-verdict">
            <p className="hero-question">Who got out after the call?</p>
            <h1 id="verdict-title" data-testid="report-verdict">
              <span className="hero-figure">{report.recoveredCount}</span> of {report.sample.size} observed wallets recovered their outlay by {report.cutoffLabel}.
            </h1>
            <p className="hero-context">
              {report.unresolvedCount} outcomes remain unresolved and stay in the total. Mint <code title={report.mint}>{compactMint(report.mint)}</code> · call at {formatUtc(report.sourceTime)}
            </p>
          </div>
          <nav className="checkpoint-switch" aria-label="Compare report checkpoints">
            <span className="switch-label">Checkpoint</span>
            <div className="segmented">
              <button type="button" aria-pressed={isDay} className={isDay ? 'active' : ''} onClick={() => navigate(`/reports/${dayReportId}`)}>24h</button>
              <button type="button" aria-pressed={isWeek} className={isWeek ? 'active' : ''} onClick={() => navigate(`/reports/${weekReportId}`)}>7d</button>
            </div>
            <button type="button" className="hero-action" onClick={() => navigate(`/reports/${report.reportId}/share`)}>
              <IconShare size={16} />Share card
            </button>
          </nav>
        </div>
        <ExitTally counts={report.counts} total={report.sample.size} tone="hero" label={`Outcomes at ${report.cutoffLabel}`} />
      </section>

      {report.synthetic ? (
        <div className="notice tone-warning" data-testid="synthetic-banner" role="note">
          <IconAlert size={18} />
          <p><strong>Synthetic rehearsal</strong> — every value is fixture-generated and no live wallet, market, or identity claim is being made.</p>
        </div>
      ) : null}

      <section className="stat-strip" aria-label="Final report counts" data-testid="stat-strip">
        <div className="stat-card stat-key">
          <span className="stat-label">Recovered outlay</span>
          <span className="stat-value" data-testid="final-recovered-count">{report.recoveredCount}</span>
          <span className="stat-meta">of {report.sample.size} wallets</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Closed above cost</span>
          <span className="stat-value">{report.closedProfitCount}</span>
          <span className="stat-meta">fully exited in profit</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Below cost</span>
          <span className="stat-value">{stillBelow}</span>
          <span className="stat-meta">{report.counts.open_outstanding} holding · {report.counts.closed_loss} closed</span>
        </div>
        <div className="stat-card">
          <span className="stat-label">Unknown</span>
          <span className="stat-value" data-testid="final-unknown-count">{report.unresolvedCount}</span>
          <span className="stat-meta">counted, not guessed</span>
        </div>
      </section>

      <div className="split-grid cinema-grid">
        <section className="panel replay-panel" aria-label="Replay">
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
          <dl className="now-strip" aria-label="Current replay summary">
            <div><dt>after call</dt><dd>{formatElapsed(currentTime)}</dd></div>
            <div><dt>entered</dt><dd>{snapshot.enteredCount}</dd></div>
            <div><dt>not entered</dt><dd>{pendingNow}</dd></div>
            <div><dt>recovered now</dt><dd>{snapshot.recoveredCount}</dd></div>
            <div><dt>unknown now</dt><dd>{snapshot.unresolvedCount}</dd></div>
          </dl>
        </section>
        <WalletGrid report={report} snapshot={snapshot} currentTime={currentTime} selectedWalletId={selectedWalletId} onSelect={setSelectedWalletId} />
      </div>

      <AskBar report={report} onOpenWallet={openWalletFromAsk} onOpenCheckpoint={openCheckpointFromAsk} />

      <div className="split-grid ledger-grid">
        <WalletTable report={report} snapshot={snapshot} currentTime={currentTime} selectedWalletId={selectedWalletId} onSelect={setSelectedWalletId} />
        <WalletEvidence report={report} snapshot={snapshot} walletId={selectedWalletId} currentTime={currentTime} />
      </div>
    </main>
  );
}
