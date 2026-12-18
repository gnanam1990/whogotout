import '../ask/privateRenderer';
import { Renderer, type ActionEvent } from '@openuidev/react-lang';
import { useEffect, useMemo, useRef, useState, type FormEvent } from 'react';
import { computeReplaySnapshot, type ReplayReport } from '@whogotout/core';
import {
  ASK_DEMO_QUESTIONS,
  walletInputsFromReport,
  type AskDone,
  type AskFacts,
  type AskMode
} from '@whogotout/core/ask';
import { askStream, type AskSource } from '../ask/askStream';
import { AskHostContext, askLibrary, type AskHost } from '../ask/library';
import { checkedProgram } from '../ask/replay';
import { ApiError } from '../lib/api';
import { IconAlert, IconLive, IconReplay, IconSend } from './Icons';

interface AskBarProps {
  report: ReplayReport;
  /** Host navigation: select a wallet and move the replay to the answer's checkpoint. */
  onOpenWallet: (walletId: string, atSeconds: number) => void;
  /** Host navigation: open the report for another checkpoint. */
  onOpenCheckpoint: (checkpoint: '24h' | '7d') => void;
}

const FALLBACK_LABEL: Record<NonNullable<AskDone['fallback']>, string> = {
  provider_unavailable: 'model unavailable',
  invalid_output: 'model output rejected'
};

function modeLabel(done: AskDone | null, source: AskSource | null): string {
  if (!done) return 'Streaming…';
  if (done.mode === 'live') return 'Generated live by the model · every number from WhoGotOut';
  if (done.fallback) return `Code-built screen (${FALLBACK_LABEL[done.fallback]}) · every number from WhoGotOut`;
  if (source === 'recorded') return 'Recorded replay stream · no model · every number from WhoGotOut';
  if (source === 'offline') return 'Offline code-built screen (API unreachable) · no model · every number from WhoGotOut';
  return 'Replay layout · no model · every number from WhoGotOut';
}

/** The short mode word shown in the badge: never call replay data live. */
function modeWord(done: AskDone | null, streamMode: AskMode | null): 'Live' | 'Replay' | 'Streaming' {
  const current = done?.mode ?? streamMode;
  if (!current) return 'Streaming';
  return current === 'live' ? 'Live' : 'Replay';
}

/** Shaped like an answer (title, headline, three facts, a chart box) so the stream lands without a jump. */
function AnswerSkeleton() {
  return (
    <div className="ask-skeleton" data-testid="ask-skeleton">
      <span className="visually-hidden">Building your answer…</span>
      <div className="skeleton skeleton-title" />
      <div className="skeleton skeleton-headline" />
      <div className="skeleton-row">
        <div className="skeleton skeleton-fact" />
        <div className="skeleton skeleton-fact" />
        <div className="skeleton skeleton-fact" />
      </div>
      <div className="skeleton skeleton-box" />
    </div>
  );
}

/** Strips a code fence the model may open with, so the streaming preview can still parse. */
const unfence = (text: string) => text.replace(/^\s*```[^\n]*\n?/, '').replace(/```\s*$/, '');

export function AskBar({ report, onOpenWallet, onOpenCheckpoint }: AskBarProps) {
  const [question, setQuestion] = useState('');
  const [asked, setAsked] = useState<string | null>(null);
  const [facts, setFacts] = useState<AskFacts | null>(null);
  const [mode, setMode] = useState<AskMode | null>(null);
  const [preview, setPreview] = useState('');
  const [done, setDone] = useState<AskDone | null>(null);
  const [source, setSource] = useState<AskSource | null>(null);
  const [error, setError] = useState<string | null>(null);
  const abort = useRef<AbortController | null>(null);

  useEffect(() => () => abort.current?.abort(), []);
  useEffect(() => {
    // A new report means new facts; drop any answer that was built on the old ones.
    abort.current?.abort();
    setAsked(null);
    setFacts(null);
    setDone(null);
    setError(null);
  }, [report.reportId]);

  async function ask(text: string) {
    const trimmed = text.trim();
    if (!trimmed) return;
    abort.current?.abort();
    const controller = new AbortController();
    abort.current = controller;
    setAsked(trimmed);
    setFacts(null);
    setMode(null);
    setPreview('');
    setDone(null);
    setSource(null);
    setError(null);
    let gotDone = false;
    try {
      const from = await askStream(
        report,
        trimmed,
        (event) => {
          if (controller.signal.aborted) return;
          if (event.event === 'facts') {
            setFacts(event.data.facts);
            setMode(event.data.mode);
          } else if (event.event === 'delta') {
            setPreview((current) => current + event.data.text);
          } else {
            gotDone = true;
            setDone(event.data);
          }
        },
        controller.signal
      );
      if (controller.signal.aborted) return;
      setSource(from);
      // A stream that closes without its final event (server stopped, proxy cut it) must not hang the bar.
      if (!gotDone) setError('The answer was cut off. Try again.');
    } catch (cause) {
      if (controller.signal.aborted) return;
      setError(cause instanceof ApiError && cause.status === 429 ? 'Too many questions. Wait a minute and ask again.' : 'The question could not be answered. Try again.');
    }
  }

  function onSubmit(event: FormEvent) {
    event.preventDefault();
    void ask(question);
  }

  // The client validates the final program again; an invalid one is replaced by the code-built one.
  const final = useMemo(() => (done && facts ? checkedProgram(done, facts) : null), [done, facts]);

  function onAction(event: ActionEvent) {
    // Actions work only on the final, validated program, and they only navigate.
    if (!final || !facts) return;
    const params = event.params ?? {};
    if (event.type === 'OpenWallet' && typeof params.walletId === 'string') {
      const known = facts.wallet?.walletId === params.walletId || facts.states.some((entry) => entry.walletIds.includes(params.walletId as string));
      if (known) onOpenWallet(params.walletId, facts.atSeconds);
    } else if (event.type === 'OpenCheckpoint' && facts.checkpointTarget && params.checkpoint === facts.checkpointTarget) {
      onOpenCheckpoint(facts.checkpointTarget);
    }
  }

  const host: AskHost | null = useMemo(() => {
    if (!facts) return null;
    const snapshot = computeReplaySnapshot(walletInputsFromReport(report), facts.atSeconds, report.cutoffSeconds);
    return { facts, report, snapshot, onSelectWallet: (walletId: string) => onOpenWallet(walletId, facts.atSeconds) };
  }, [facts, report, onOpenWallet]);

  const streaming = asked !== null && done === null && error === null;
  // Live deltas are unvalidated model text, so only replay (code-built) deltas render before done.
  const program = final ? final.program : mode === 'replay' ? unfence(preview) : '';

  const word = modeWord(final, mode);

  return (
    <section className="panel ask-panel" aria-labelledby="ask-title" data-testid="ask-panel">
      <div className="panel-heading with-aside">
        <div>
          <p className="overline">Ask WhoGotOut · OpenUI</p>
          <h2 id="ask-title">Ask about this replay</h2>
        </div>
        <p className="ask-contract">OpenUI picks the screen, the accounting code supplies every number.</p>
      </div>
      <form className="ask-form" onSubmit={onSubmit}>
        <label htmlFor="ask-question" className="visually-hidden">Ask about this replay</label>
        <input
          id="ask-question"
          data-testid="ask-input"
          maxLength={500}
          placeholder="Who got their money back? Who is still stuck? Open wallet W051"
          value={question}
          onChange={(event) => setQuestion(event.target.value)}
        />
        <button type="submit" className="primary-action" disabled={!question.trim() || streaming}>
          <span>Ask</span>
          <IconSend size={16} />
        </button>
      </form>
      {question.length > 400 ? <p className="char-count" aria-live="polite">{question.length} / 500 characters</p> : null}
      <div className="ask-suggestions" role="group" aria-label="Example questions">
        {ASK_DEMO_QUESTIONS.map((suggestion) => (
          <button
            key={suggestion}
            type="button"
            className="chip-button"
            disabled={streaming}
            onClick={() => {
              setQuestion(suggestion);
              void ask(suggestion);
            }}
          >
            {suggestion}
          </button>
        ))}
      </div>
      {!asked ? (
        <p className="ask-empty" data-testid="ask-empty">
          Ask how many wallets recovered their cost, who is still holding below cost, one wallet’s receipt, or how early buyers compare with later ones.
        </p>
      ) : null}
      {error ? (
        <div className="notice tone-negative ask-error" role="alert">
          <IconAlert size={18} />
          <p>{error}</p>
          {asked ? (
            <button type="button" className="secondary-action small" onClick={() => void ask(asked)}>Retry</button>
          ) : null}
        </div>
      ) : null}
      {asked && !error ? (
        <div className="ask-result" aria-live="polite" aria-busy={streaming}>
          <div className="ask-status">
            <span className="ask-asked">You asked: “{asked}”</span>
            <span className="ask-badges">
              <span className={`mode-badge mode-${word.toLowerCase()}`}>
                {word === 'Live' ? <IconLive size={14} /> : <IconReplay size={14} />}
                {word}
              </span>
              <span className="ask-mode" data-testid="ask-mode">{modeLabel(final, source)}</span>
              {facts?.summary.synthetic ? <span className="synthetic-tag" data-testid="ask-synthetic">Synthetic rehearsal data</span> : null}
            </span>
          </div>
          <div data-testid="ask-answer" className="ask-answer-region">
            {streaming && !program ? <AnswerSkeleton /> : null}
            {host && program ? (
              <AskHostContext.Provider value={host}>
                <Renderer response={program} library={askLibrary} isStreaming={streaming} onAction={onAction} />
              </AskHostContext.Provider>
            ) : null}
          </div>
          {final ? (
            <details className="ask-source">
              <summary>View the OpenUI Lang program</summary>
              <pre data-testid="openui-source">{final.program}</pre>
            </details>
          ) : null}
          <p className="ask-footnote">Not financial advice. The model never sees a count; it only picks and orders these blocks.</p>
        </div>
      ) : null}
    </section>
  );
}
