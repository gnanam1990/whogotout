import { parseSseBlock, type AskStreamEvent } from '@whogotout/core/ask';
import type { ReplayReport } from '@whogotout/core';
import { ApiError, apiBase, isStaticDemo } from '../lib/api';
import { localAskEvents, staticAskEvents } from './replay';

/*
 * Reads POST /v1/ask (server-sent events over a POST, so EventSource cannot be used). The static
 * Pages build has no server, so it plays back a recorded replay stream instead; when the API cannot
 * be reached the same code-built answer is played locally and labelled offline.
 */

export type AskSource = 'api' | 'recorded' | 'built' | 'offline';

const PLAYBACK_DELAY_MS = 60;

function wait(ms: number, signal: AbortSignal): Promise<void> {
  return new Promise((resolve) => {
    const timer = window.setTimeout(resolve, ms);
    signal.addEventListener('abort', () => {
      window.clearTimeout(timer);
      resolve();
    });
  });
}

async function play(events: AskStreamEvent[], onEvent: (event: AskStreamEvent) => void, signal: AbortSignal): Promise<void> {
  for (const event of events) {
    if (signal.aborted) return;
    onEvent(event);
    if (event.event === 'delta') await wait(PLAYBACK_DELAY_MS, signal);
  }
}

async function readStream(response: Response, onEvent: (event: AskStreamEvent) => void): Promise<void> {
  if (!response.body) throw new ApiError('The answer stream was empty', response.status);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  for (;;) {
    const { done, value } = await reader.read();
    buffer += decoder.decode(value, { stream: !done }).replace(/\r\n/g, '\n');
    const blocks = buffer.split('\n\n');
    buffer = done ? '' : (blocks.pop() ?? '');
    for (const block of blocks) {
      const event = parseSseBlock(block);
      if (event) onEvent(event);
    }
    if (done) return;
  }
}

export async function askStream(
  report: ReplayReport,
  question: string,
  onEvent: (event: AskStreamEvent) => void,
  signal: AbortSignal
): Promise<AskSource> {
  if (isStaticDemo) {
    const { source, events } = staticAskEvents(report, question);
    await play(events, onEvent, signal);
    return source;
  }
  let response: Response;
  try {
    response = await fetch(`${apiBase}/v1/ask`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reportId: report.reportId, question }),
      cache: 'no-store',
      signal
    });
  } catch (error) {
    if (signal.aborted) throw error;
    // The API is unreachable: answer with the same code-built program, computed here.
    await play(localAskEvents(report, question), onEvent, signal);
    return 'offline';
  }
  if (!response.ok) {
    const body = (await response.json().catch(() => ({}))) as { error?: { message?: string } };
    throw new ApiError(body.error?.message ?? 'The question could not be answered', response.status);
  }
  await readStream(response, onEvent);
  return 'api';
}
