import type { IncomingMessage, ServerResponse } from 'node:http';
import { setTimeout as sleep } from 'node:timers/promises';
import {
  buildAskFacts,
  classifyIntent,
  extractProgram,
  factsDigest,
  formatSse,
  modelInput,
  programPieces,
  replayProgram,
  systemPrompt,
  validateProgram,
  type AskDone,
  type AskFacts,
  type AskMode,
  type AskStreamEvent,
  type Intent
} from '@whogotout/core/ask';
import type { ApiRuntimeConfig } from './config.js';
import { HttpError } from './errors.js';
import { streamCompletion } from './live.js';
import type { Store } from './store.js';

export { ASK_DEMO_QUESTIONS, parseSse, type AskStreamEvent } from '@whogotout/core/ask';

/*
 * POST /v1/ask { reportId, question, cutoffSeconds? } — "Ask WhoGotOut". Streams server-sent events
 * (see packages/core/src/ask/stream.ts). Live mode asks the model to pick and order components;
 * replay mode (the default, no key needed) streams the code-built program. A provider failure or an
 * invalid program falls back to the code-built program, labelled.
 */

const MAX_QUESTION_CHARS = 500;
const MINUTE_MS = 60_000;
/** No report covers more than a year after the call. */
const MAX_CUTOFF_SECONDS = 366 * 86_400;

export interface AskContext {
  store: Store;
  config: ApiRuntimeConfig;
  fetch: typeof fetch;
  allow: (key: string) => boolean;
}

export interface AskRateLimiter {
  allow: (key: string) => boolean;
  trackedKeys: () => number;
}

/**
 * A per-client sliding window. Idle clients are forgotten once a minute, and at most `maxKeys`
 * clients are tracked, so memory stays bounded however many addresses ask.
 */
export function askRateLimiter(
  perMinute: number,
  options: { now?: () => number; maxKeys?: number } = {}
): AskRateLimiter {
  const now = options.now ?? Date.now;
  const maxKeys = options.maxKeys ?? 10_000;
  const hits = new Map<string, number[]>();
  let lastSweep = now();
  const sweep = (time: number) => {
    for (const [key, times] of hits) {
      if (times.every((hit) => time - hit >= MINUTE_MS)) hits.delete(key);
    }
    lastSweep = time;
  };
  return {
    allow: (key) => {
      const time = now();
      if (time - lastSweep >= MINUTE_MS) sweep(time);
      const recent = (hits.get(key) ?? []).filter((hit) => time - hit < MINUTE_MS);
      if (recent.length >= perMinute) {
        hits.set(key, recent);
        return false;
      }
      hits.delete(key);
      // Map keeps insertion order, so the first key is the client seen longest ago.
      while (hits.size >= maxKeys) {
        const oldest = hits.keys().next().value;
        if (oldest === undefined) break;
        hits.delete(oldest);
      }
      hits.set(key, [...recent, time]);
      return true;
    },
    trackedKeys: () => hits.size
  };
}

/** Checked before the body is read, so throttled clients cost no parsing. One budget per client. */
export function assertAskAllowed(request: IncomingMessage, context: AskContext): void {
  if (!context.allow(request.socket.remoteAddress ?? 'unknown')) {
    throw new HttpError(429, 'rate_limited', 'Too many questions. Wait a minute and ask again.');
  }
}

interface AskRequest {
  reportId: string;
  question: string;
  cutoffSeconds?: number | undefined;
}

function parseAskBody(body: Record<string, unknown>): AskRequest {
  const reportId = typeof body.reportId === 'string' ? body.reportId.trim() : '';
  const question = typeof body.question === 'string' ? body.question.replace(/[\u0000-\u001f\u007f]/g, ' ').trim() : '';
  if (!reportId || reportId.length > 128) throw new HttpError(422, 'invalid_report_id', 'reportId is required');
  if (!question || question.length > MAX_QUESTION_CHARS) {
    throw new HttpError(422, 'invalid_question', `question must be 1-${MAX_QUESTION_CHARS} characters`);
  }
  const cutoff = body.cutoffSeconds;
  if (cutoff !== undefined && (typeof cutoff !== 'number' || !Number.isInteger(cutoff) || cutoff < 0 || cutoff > MAX_CUTOFF_SECONDS)) {
    throw new HttpError(422, 'invalid_cutoff', 'cutoffSeconds must be a whole number of seconds');
  }
  return { reportId, question, ...(typeof cutoff === 'number' ? { cutoffSeconds: cutoff } : {}) };
}

function isLive(config: ApiRuntimeConfig): boolean {
  return config.askMode === 'live' && Boolean(config.thesysApiKey) && Boolean(config.modelName);
}

/** Streams the model's pieces through, then validates the whole program against the facts. */
async function streamLive(
  send: (event: AskStreamEvent) => void,
  context: AskContext,
  question: string,
  intent: Intent,
  facts: AskFacts,
  signal: AbortSignal
): Promise<AskDone> {
  const fallback = replayProgram(intent, facts);
  const { config } = context;
  let text = '';
  try {
    const live = streamCompletion(
      {
        baseUrl: config.modelBaseUrl ?? 'https://api.thesys.dev/v1',
        model: config.modelName ?? '',
        apiKey: config.thesysApiKey ?? '',
        timeoutMs: config.modelTimeoutMs ?? 20_000,
        fetch: context.fetch,
        signal
      },
      systemPrompt(),
      modelInput(question, intent, facts)
    );
    for await (const piece of live) {
      if (signal.aborted) break;
      text += piece;
      send({ event: 'delta', data: { text: piece } });
    }
  } catch (error) {
    console.error('[ask] provider failed:', error instanceof Error ? error.message : 'unknown');
    return { mode: 'replay', intent, program: fallback, fallback: 'provider_unavailable' };
  }
  // The reader left: nothing will be shown, so skip validating a partial program.
  if (signal.aborted) return { mode: 'replay', intent, program: fallback, fallback: 'provider_unavailable' };
  const check = validateProgram(extractProgram(text), facts);
  // Only the validator's canonical re-print is sent, never the raw model text.
  return check.ok
    ? { mode: 'live', intent, program: check.program }
    : { mode: 'replay', intent, program: fallback, fallback: 'invalid_output', errors: [...check.errors] };
}

async function streamReplay(send: (event: AskStreamEvent) => void, program: string, delayMs: number, signal: AbortSignal): Promise<void> {
  for (const text of programPieces(program)) {
    if (signal.aborted) return;
    send({ event: 'delta', data: { text } });
    if (delayMs > 0) await sleep(delayMs);
  }
}

export async function handleAsk(
  request: IncomingMessage,
  response: ServerResponse,
  body: Record<string, unknown>,
  context: AskContext
): Promise<void> {
  const ask = parseAskBody(body);
  const report = await context.store.getReport(ask.reportId);
  if (!report) throw new HttpError(404, 'not_found', 'Report not found');

  const facts = buildAskFacts(report, { question: ask.question, atSeconds: ask.cutoffSeconds });
  const intent = classifyIntent(ask.question);
  const digest = factsDigest(facts);
  const mode: AskMode = isLive(context.config) ? 'live' : 'replay';

  response.writeHead(200, {
    'content-type': 'text/event-stream; charset=utf-8',
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'x-mode': mode,
    'x-facts-digest': digest,
    'access-control-allow-origin': context.config.publicWebOrigin,
    'access-control-expose-headers': 'x-mode,x-facts-digest'
  });

  // A reader who leaves stops the replay and cancels the upstream model request.
  const upstream = new AbortController();
  response.on('close', () => {
    if (!response.writableFinished) upstream.abort();
  });
  const send = (event: AskStreamEvent) => {
    if (!upstream.signal.aborted) response.write(formatSse(event));
  };

  send({ event: 'facts', data: { facts, digest, mode } });
  let done: AskDone;
  if (mode === 'live') {
    done = await streamLive(send, context, ask.question, intent, facts, upstream.signal);
  } else {
    done = { mode: 'replay', intent, program: replayProgram(intent, facts) };
    await streamReplay(send, done.program, context.config.askDelayMs ?? 60, upstream.signal);
  }
  send({ event: 'done', data: done });
  response.end();
}
