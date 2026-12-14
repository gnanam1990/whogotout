import { useState, type FormEvent } from 'react';
import { DEMO_MINT, DEMO_SOURCE_TIME } from '@whogotout/core';
import { createCase, demoReportIds } from '../lib/api';
import type { Navigate } from '../lib/router';

function toUtcIso(localValue: string): string {
  if (!localValue) return '';
  return `${localValue.length === 16 ? `${localValue}:00` : localValue}Z`;
}

export function StartScreen({ navigate }: { navigate: Navigate }) {
  const [mint, setMint] = useState('');
  const [sourceTime, setSourceTime] = useState('');
  const [sourceUrl, setSourceUrl] = useState('');
  const [error, setError] = useState('');
  const [pending, setPending] = useState(false);

  const fillDemo = () => {
    setMint(DEMO_MINT);
    setSourceTime(DEMO_SOURCE_TIME.slice(0, 16));
    setSourceUrl('https://example.com/manual-call/abc123');
    setError('');
  };

  const submit = async (event: FormEvent) => {
    event.preventDefault();
    setError('');
    if (!mint.trim() || !sourceTime) {
      setError('Enter the exact token mint and the UTC timestamp you verified yourself.');
      return;
    }
    setPending(true);
    try {
      const result = await createCase({
        mint: mint.trim(),
        sourceTime: toUtcIso(sourceTime),
        ...(sourceUrl.trim() ? { sourceUrl: sourceUrl.trim() } : {})
      });
      if (result.case.status === 'ready' && result.case.reportIds[0]) {
        navigate(`/reports/${result.case.reportIds[0]}`);
        return;
      }
      setError(result.case.coverageNotes[0] ?? 'This case is blocked until enough provider coverage is available.');
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Case creation failed.');
    } finally {
      setPending(false);
    }
  };

  return (
    <main className="start-shell">
      <section className="hero-panel" aria-labelledby="start-title">
        <div className="giant-word" aria-hidden="true">WhoGotOut</div>
        <div className="orbit-badge" aria-hidden="true">
          <svg viewBox="0 0 120 120">
            <defs>
              <path id="orbit-circle" d="M 60,60 m -44,0 a 44,44 0 1,1 88,0 a 44,44 0 1,1 -88,0" />
            </defs>
            <circle className="orbit-disc" cx="60" cy="60" r="25" />
            <text className="orbit-center" x="60" y="60">100</text>
            <g className="orbit-ring">
              <text className="orbit-text">
                <textPath href="#orbit-circle">EXACT ARITHMETIC · 100 OBSERVED WALLETS · NO HERO WORSHIP ·</textPath>
              </text>
            </g>
          </svg>
        </div>
        <div className="hero-content">
          <div className="logo-row">
            <span className="logo-mark" aria-hidden="true">W</span>
            <span className="eyebrow">Money Flow Cinema</span>
          </div>
          <h1 id="start-title">How many buyers actually <em>got their money back?</em></h1>
          <p className="hero-copy">
            Enter a token mint and the exact UTC time of the public call you verified yourself. The replay follows the first observed buyers, separates exits from recoveries, and leaves unknown outcomes unknown.
          </p>
          <button type="button" className="primary-action" data-testid="open-demo" onClick={() => navigate(`/reports/${demoReportIds.day}`)}>
            Open documented synthetic rehearsal
          </button>
        </div>
      </section>

      <section className="case-form-card" aria-labelledby="case-form-title">
        <div className="card-heading-row">
          <div>
            <p className="eyebrow">Start a replay</p>
            <h2 id="case-form-title">Manual evidence, exact arithmetic</h2>
          </div>
          <button type="button" className="secondary-action small" onClick={fillDemo}>Use documented example</button>
        </div>
        <form onSubmit={submit} noValidate={false}>
          <label>
            Exact SPL token mint
            <input value={mint} onChange={(event) => setMint(event.target.value)} placeholder="11111111111111111111111111111111" autoComplete="off" required />
          </label>
          <label>
            UTC time of the public call
            <input type="datetime-local" value={sourceTime} onChange={(event) => setSourceTime(event.target.value)} required />
            <span className="field-note">Enter the timestamp in UTC. Manual timestamps are never labeled verified.</span>
          </label>
          <label>
            Public source URL <span className="optional">optional</span>
            <input type="url" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://example.com/post" />
          </label>
          {error ? <div className="form-error" role="alert">{error}</div> : null}
          <button type="submit" className="primary-action full" disabled={pending}>{pending ? 'Checking coverage…' : 'Build replay'}</button>
        </form>
      </section>
    </main>
  );
}
