import type { AskFacts } from './facts.js';
import type { Intent } from './program.js';

/*
 * The wire format of POST /v1/ask, shared by the API, the browser client and the recorded replays
 * that the static Pages build plays back:
 *   facts { facts, digest, mode }   every figure the answer may show, computed by existing code
 *   delta { text }                  pieces of the OpenUI Lang program as they arrive
 *   done  { mode, intent, program, fallback?, errors? }   the validated program to render
 */

export const ASK_DEMO_QUESTIONS = [
  'How many of the first 100 buyers got their money back by 24 hours?',
  'Show me who is still stuck',
  'Open wallet W014',
  'Did early buyers do better than late ones?'
] as const;

export type AskMode = 'live' | 'replay';
export type AskFallback = 'provider_unavailable' | 'invalid_output';

export interface AskDone {
  mode: AskMode;
  intent: Intent;
  program: string;
  fallback?: AskFallback | undefined;
  errors?: string[] | undefined;
}

export type AskStreamEvent =
  | { event: 'facts'; data: { facts: AskFacts; digest: string; mode: AskMode } }
  | { event: 'delta'; data: { text: string } }
  | { event: 'done'; data: AskDone };

const EVENT_NAMES = new Set(['facts', 'delta', 'done']);

/** One server-sent event block. */
export function formatSse(event: AskStreamEvent): string {
  return `event: ${event.event}\ndata: ${JSON.stringify(event.data)}\n\n`;
}

/** Parses one event block, or returns null for comments, unknown events and malformed data. */
export function parseSseBlock(block: string): AskStreamEvent | null {
  let name = 'message';
  const data: string[] = [];
  for (const line of block.split('\n')) {
    if (line.startsWith('event:')) name = line.slice(6).trim();
    else if (line.startsWith('data:')) data.push(line.slice(5).replace(/^ /, ''));
  }
  if (data.length === 0 || !EVENT_NAMES.has(name)) return null;
  try {
    return { event: name, data: JSON.parse(data.join('\n')) } as AskStreamEvent;
  } catch {
    return null;
  }
}

/** Parses a whole stream body. */
export function parseSse(text: string): AskStreamEvent[] {
  return text
    .replace(/\r\n/g, '\n')
    .split('\n\n')
    .map(parseSseBlock)
    .filter((event): event is AskStreamEvent => event !== null);
}

/** Splits a program into lines (newlines kept) so the screen streams in statement by statement. */
export function programPieces(program: string): string[] {
  return program.split(/(?<=\n)/);
}
