import { describe, expect, it } from 'vitest';
import {
  ASK_DEMO_QUESTIONS,
  buildAskFacts,
  factsDigest,
  replayProgram,
  type AskStreamEvent
} from '@whogotout/core/ask';
import { buildReplayReport, demoFixture, normalizeDemoFixture, type ReplayReport } from '@whogotout/core';
import recorded from '../src/ask/recorded.json';
import { checkedProgram, localAskEvents, staticAskEvents } from '../src/ask/replay';

function report(cutoffSeconds: number, reportId: string, label: string): ReplayReport {
  return buildReplayReport({
    caseId: 'case-synthetic-rehearsal-v1',
    sampleId: 'sample-synthetic-rehearsal-v1',
    reportId,
    revision: 1,
    cutoffSeconds,
    cutoffLabel: label,
    mint: '11111111111111111111111111111111',
    sourceTime: '2026-12-01T00:00:00.000Z',
    verificationType: 'manual',
    wallets: normalizeDemoFixture(demoFixture),
    generatedAt: '2026-12-14T00:00:00.000Z'
  });
}

const day = report(86_400, 'report-synthetic-24h-r1', '24 hours');
const done = (events: AskStreamEvent[]) => {
  const last = events.at(-1);
  if (!last || last.event !== 'done') throw new Error('no done');
  return last.data;
};

describe('static Pages ask replay', () => {
  it('plays the recorded stream for a demo question', () => {
    const question = ASK_DEMO_QUESTIONS[1];
    const entry = (recorded as { reportId: string; question: string; events: AskStreamEvent[] }[]).find(
      (item) => item.reportId === day.reportId && item.question === question
    );
    const result = staticAskEvents(day, `  ${question.toLowerCase()} `);
    expect(result.source).toBe('recorded');
    expect(result.events).toEqual(entry?.events);
  });

  it('builds the same stream in the browser for any other question', () => {
    const result = staticAskEvents(day, 'Show the price chart');
    expect(result.source).toBe('built');
    const facts = buildAskFacts(day, { question: 'Show the price chart' });
    const first = result.events[0];
    expect(first?.event === 'facts' && first.data.digest).toBe(factsDigest(facts));
    expect(done(result.events)).toMatchObject({ mode: 'replay', intent: 'price', program: replayProgram('price', facts) });
  });

  it('ignores a recording whose facts no longer match the report', () => {
    const changed: ReplayReport = { ...day, wallets: day.wallets.slice(0, 99), sample: { ...day.sample, size: 99 } };
    expect(staticAskEvents(changed, ASK_DEMO_QUESTIONS[0]).source).toBe('built');
  });

  it('local events stream the program line by line', () => {
    const events = localAskEvents(day, 'Open wallet W014');
    const text = events.filter((event) => event.event === 'delta').map((event) => (event.event === 'delta' ? event.data.text : '')).join('');
    expect(text).toBe(done(events).program);
  });
});

describe('client-side validation before rendering', () => {
  const facts = buildAskFacts(day, { question: 'stuck' });

  it('keeps a valid program', () => {
    const program = replayProgram('stuck', facts);
    expect(checkedProgram({ mode: 'live', intent: 'stuck', program }, facts)).toEqual({ mode: 'live', intent: 'stuck', program });
  });

  it('renders and shows only the canonical re-print of a valid program', () => {
    const program = replayProgram('stuck', facts);
    const result = checkedProgram({ mode: 'live', intent: 'stuck', program: `// visit evil.com\n${program}` }, facts);
    expect(result).toEqual({ mode: 'live', intent: 'stuck', program });
  });

  it('replaces an invalid program with the code-built one and labels it', () => {
    const result = checkedProgram({ mode: 'live', intent: 'stuck', program: 'root = Answer("Top 3", [n])\nn = Note("Sell now.")' }, facts);
    expect(result.mode).toBe('replay');
    expect(result.fallback).toBe('invalid_output');
    expect(result.program).toBe(replayProgram('stuck', facts));
  });
});
