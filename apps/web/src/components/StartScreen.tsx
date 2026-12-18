import { useState, type FormEvent } from 'react';
import { DEMO_MINT, DEMO_SOURCE_TIME } from '@whogotout/core';
import { createCase, demoReportIds } from '../lib/api';
import type { Navigate } from '../lib/router';
import { TallyPlaceholder } from './ExitTally';
import { IconAlert } from './Icons';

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
      <section className="start-hero" aria-labelledby="start-title">
        <p className="overline on-hero">Money Flow Cinema · Solana token calls</p>
        <h1 id="start-title">How many buyers actually <em>got their money back?</em></h1>
        <p className="hero-copy">
          Enter a token mint and the exact UTC time of the public call you verified yourself. The replay follows the first observed buyers, separates exits from recoveries, and leaves unknown outcomes unknown.
        </p>
        <div className="start-tally">
          <TallyPlaceholder />
          <p className="tally-caption">One cell per observed buyer wallet. Every replay counts all of them, unknowns included.</p>
        </div>
        <div className="button-row">
          <button type="button" className="primary-action" data-testid="open-demo" onClick={() => navigate(`/reports/${demoReportIds.day}`)}>
            Open documented synthetic rehearsal
          </button>
        </div>
      </section>

      <section className="panel case-form-card" aria-labelledby="case-form-title">
        <div className="panel-heading with-aside">
          <div>
            <p className="overline">Start a replay</p>
            <h2 id="case-form-title">Manual evidence, exact arithmetic</h2>
          </div>
          <button type="button" className="secondary-action small" onClick={fillDemo}>Use documented example</button>
        </div>
        <form onSubmit={submit} noValidate={false} className="case-form">
          <label>
            <span className="field-label">Exact SPL token mint</span>
            <input value={mint} onChange={(event) => setMint(event.target.value)} placeholder="11111111111111111111111111111111" autoComplete="off" spellCheck={false} required />
          </label>
          <label>
            <span className="field-label">UTC time of the public call</span>
            <input type="datetime-local" value={sourceTime} onChange={(event) => setSourceTime(event.target.value)} required />
            <span className="field-note">Enter the timestamp in UTC. Manual timestamps are never labeled verified.</span>
          </label>
          <label>
            <span className="field-label">Public source URL <span className="optional">optional</span></span>
            <input type="url" value={sourceUrl} onChange={(event) => setSourceUrl(event.target.value)} placeholder="https://example.com/post" />
          </label>
          {error ? (
            <div className="notice tone-negative" role="alert">
              <IconAlert size={18} />
              <p>{error}</p>
            </div>
          ) : null}
          <button type="submit" className="primary-action full" disabled={pending}>{pending ? 'Checking coverage…' : 'Build replay'}</button>
        </form>
      </section>

      <section className="method-steps" aria-labelledby="method-title">
        <h2 id="method-title" className="visually-hidden">How a replay is read</h2>
        <ol>
          <li>
            <span className="step-number">01</span>
            <strong>Pin the call</strong>
            <span>The exact mint and the UTC minute the post went public.</span>
          </li>
          <li>
            <span className="step-number">02</span>
            <strong>Fix the buyer list</strong>
            <span>The first observed buyer wallets after the call, fixed together with their coverage notes.</span>
          </li>
          <li>
            <span className="step-number">03</span>
            <strong>Count who recovered cost</strong>
            <span>Sales against outlay in integer lamports, at 24 hours and 7 days.</span>
          </li>
          <li>
            <span className="step-number">04</span>
            <strong>Keep unknowns in the total</strong>
            <span>A wallet the records cannot reconcile stays unresolved, never guessed.</span>
          </li>
        </ol>
      </section>
    </main>
  );
}
