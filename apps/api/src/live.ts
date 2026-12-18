import { MAX_PROGRAM_CHARS } from '@whogotout/core/ask';

/*
 * One streaming OpenAI-compatible chat completion against Thesys (or MODEL_BASE_URL): no tools, no
 * retries, bounded in time and size. It yields text pieces as they arrive. The caller validates the
 * whole program at the end, so nothing here is trusted.
 */

export interface LiveOptions {
  baseUrl: string;
  model: string;
  apiKey: string;
  timeoutMs: number;
  fetch: typeof fetch;
  /** Aborts the upstream request when the reader's connection goes away. */
  signal?: AbortSignal | undefined;
}

export const MAX_STREAM_CHARS = MAX_PROGRAM_CHARS * 2;

export class ProviderError extends Error {}

function deltaOf(line: string): string | null {
  if (!line.startsWith('data:')) return null;
  const payload = line.slice(5).trim();
  if (!payload || payload === '[DONE]') return null;
  try {
    const json = JSON.parse(payload) as { choices?: { delta?: { content?: unknown } }[] };
    const content = json.choices?.[0]?.delta?.content;
    return typeof content === 'string' ? content : null;
  } catch {
    throw new ProviderError('provider sent a malformed stream event');
  }
}

export async function* streamCompletion(options: LiveOptions, system: string, user: string): AsyncGenerator<string> {
  const timeout = AbortSignal.timeout(options.timeoutMs);
  // The bearer key is never sent in clear text.
  if (!/^https:\/\//i.test(options.baseUrl)) throw new ProviderError('provider URL must use https');
  const response = await options.fetch(`${options.baseUrl.replace(/\/$/, '')}/chat/completions`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', authorization: `Bearer ${options.apiKey}` },
    body: JSON.stringify({
      model: options.model,
      stream: true,
      messages: [
        { role: 'system', content: system },
        { role: 'user', content: user }
      ]
    }),
    signal: options.signal ? AbortSignal.any([timeout, options.signal]) : timeout
  });
  if (!response.ok || !response.body) throw new ProviderError(`provider status ${response.status}`);
  const reader = response.body.getReader();
  const decoder = new TextDecoder();
  let buffer = '';
  let total = 0;
  let finished = false;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      buffer += decoder.decode(value, { stream: !done });
      const lines = buffer.split('\n');
      buffer = done ? '' : (lines.pop() ?? '');
      // A line that never ends would otherwise grow without bound.
      if (buffer.length > MAX_STREAM_CHARS) throw new ProviderError('provider line too long');
      for (const line of lines) {
        const piece = deltaOf(line.trim());
        if (!piece) continue;
        total += piece.length;
        if (total > MAX_STREAM_CHARS) throw new ProviderError('provider response too large');
        yield piece;
      }
      if (done) {
        finished = true;
        return;
      }
    }
  } finally {
    // Stopping early (caller break, error, oversize) closes the upstream stream so it stops spending tokens.
    if (!finished) await reader.cancel().catch(() => undefined);
  }
}
