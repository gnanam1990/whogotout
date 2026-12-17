import {
  buildAskFacts,
  classifyIntent,
  factsDigest,
  programPieces,
  replayProgram,
  validateProgram,
  type AskDone,
  type AskFacts,
  type AskStreamEvent
} from '@whogotout/core/ask';
import type { ReplayReport } from '@whogotout/core';
import recorded from './recorded.json';

/*
 * Ask answers that need no server. The static GitHub Pages build plays back the API's recorded
 * replay stream for the demo questions; any other question (or a recording whose facts no longer
 * match the report) is answered by the same code-built program, computed here in the browser.
 */

interface Recording {
  reportId: string;
  question: string;
  events: AskStreamEvent[];
}

const RECORDINGS = recorded as Recording[];

const normalise = (question: string) => question.trim().replace(/\s+/g, ' ').toLowerCase();

/** The code-built stream for one question: facts, the program line by line, then done. */
export function localAskEvents(report: ReplayReport, question: string): AskStreamEvent[] {
  const facts = buildAskFacts(report, { question });
  const intent = classifyIntent(question);
  const program = replayProgram(intent, facts);
  return [
    { event: 'facts', data: { facts, digest: factsDigest(facts), mode: 'replay' } },
    ...programPieces(program).map((text): AskStreamEvent => ({ event: 'delta', data: { text } })),
    { event: 'done', data: { mode: 'replay', intent, program } }
  ];
}

/** A recorded stream when one exists for this report and question and its facts still match. */
export function staticAskEvents(report: ReplayReport, question: string): { source: 'recorded' | 'built'; events: AskStreamEvent[] } {
  const wanted = normalise(question);
  const recording = RECORDINGS.find((entry) => entry.reportId === report.reportId && normalise(entry.question) === wanted);
  const first = recording?.events[0];
  if (recording && first?.event === 'facts') {
    const expected = factsDigest(buildAskFacts(report, { question: recording.question }));
    if (first.data.digest === expected) return { source: 'recorded', events: recording.events };
  }
  return { source: 'built', events: localAskEvents(report, question) };
}

/**
 * Validates the final program again in the browser. A valid one is replaced by its canonical
 * re-print, so model comments never render or show; an invalid one by the code-built program.
 */
export function checkedProgram(done: AskDone, facts: AskFacts): AskDone {
  const check = validateProgram(done.program, facts);
  if (check.ok) return check.program === done.program ? done : { ...done, program: check.program };
  return { mode: 'replay', intent: done.intent, program: replayProgram(done.intent, facts), fallback: 'invalid_output', errors: [...check.errors] };
}
