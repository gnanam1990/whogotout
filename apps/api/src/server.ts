import { createHash, randomUUID } from 'node:crypto';
import { createServer, type IncomingMessage, type Server, type ServerResponse } from 'node:http';
import {
  DEMO_CASE_ID,
  DEMO_MINT,
  DEMO_SOURCE_TIME,
  validatePublicSourceUrl,
  validateSolanaMint,
  validateSourceTime
} from '@whogotout/core';
import { askRateLimiter, assertAskAllowed, handleAsk, type AskContext } from './ask.js';
import type { ApiRuntimeConfig } from './config.js';
import { buildDemoReports, seedSyntheticDemo } from './demo.js';
import { HttpError, errorBody } from './errors.js';
import { tryServeStatic } from './static.js';
import { StoreError, type CaseRecord, type Store } from './store.js';

const JSON_LIMIT_BYTES = 16_384;
const CORRECTION_LIMIT = 5;
const CORRECTION_WINDOW_MS = 60_000;

export interface ApiServerOptions {
  store: Store;
  config: ApiRuntimeConfig;
  /** The fetch used for the model provider in live ask mode; tests pass a fake. */
  askFetch?: typeof fetch;
}

function sendJson(response: ServerResponse, status: number, body: unknown, config: ApiRuntimeConfig): void {
  if (response.writableEnded) return;
  const payload = JSON.stringify(body);
  response.writeHead(status, {
    'content-type': 'application/json; charset=utf-8',
    'content-length': Buffer.byteLength(payload),
    'cache-control': 'no-store',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'none'; frame-ancestors 'none'; base-uri 'none'",
    'access-control-allow-origin': config.publicWebOrigin,
    'access-control-allow-methods': 'GET,POST,OPTIONS',
    'access-control-allow-headers': 'content-type,idempotency-key'
  });
  response.end(payload);
}

async function readJson(request: IncomingMessage): Promise<Record<string, unknown>> {
  let size = 0;
  const chunks: Buffer[] = [];
  for await (const chunk of request) {
    const buffer = Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk);
    size += buffer.length;
    if (size > JSON_LIMIT_BYTES) {
      throw new HttpError(413, 'payload_too_large', 'JSON body exceeds 16 KiB');
    }
    chunks.push(buffer);
  }
  try {
    const parsed: unknown = JSON.parse(Buffer.concat(chunks).toString('utf8') || '{}');
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      throw new Error('not object');
    }
    return parsed as Record<string, unknown>;
  } catch {
    throw new HttpError(400, 'invalid_json', 'Request body must be a JSON object');
  }
}

function canonicalize(value: unknown): unknown {
  if (Array.isArray(value)) return value.map(canonicalize);
  if (value && typeof value === 'object') {
    return Object.fromEntries(
      Object.entries(value as Record<string, unknown>)
        .sort(([left], [right]) => left.localeCompare(right))
        .map(([key, entry]) => [key, canonicalize(entry)])
    );
  }
  return value;
}

function payloadHash(payload: Record<string, unknown>): string {
  return createHash('sha256').update(JSON.stringify(canonicalize(payload))).digest('hex');
}

function caseIdForPayload(mint: string, sourceTime: string, hash: string): string {
  if (mint === DEMO_MINT && sourceTime === DEMO_SOURCE_TIME) return DEMO_CASE_ID;
  return `case-${hash.slice(0, 20)}`;
}

function cleanText(value: unknown, field: string, maxLength: number): string {
  if (typeof value !== 'string') {
    throw new HttpError(422, 'invalid_correction', `${field} must be a string`);
  }
  const cleaned = value.replace(/[\u0000-\u001f\u007f]/g, '').trim();
  if (!cleaned || cleaned.length > maxLength) {
    throw new HttpError(422, 'invalid_correction', `${field} must be 1-${maxLength} characters`);
  }
  return cleaned;
}

function rateLimited(bucketMap: Map<string, number[]>, key: string, nowMs: number): boolean {
  const existing = (bucketMap.get(key) ?? []).filter((timestamp) => nowMs - timestamp < CORRECTION_WINDOW_MS);
  if (existing.length >= CORRECTION_LIMIT) {
    bucketMap.set(key, existing);
    return true;
  }
  existing.push(nowMs);
  bucketMap.set(key, existing);
  return false;
}

function requireString(value: unknown): string | undefined {
  return typeof value === 'string' && value.trim() ? value.trim() : undefined;
}

async function handleCreateCase(
  request: IncomingMessage,
  response: ServerResponse,
  store: Store,
  config: ApiRuntimeConfig
): Promise<void> {
  const body = await readJson(request);
  const mint = requireString(body.mint);
  const sourceTimeInput = requireString(body.sourceTime);
  const sourceUrl = requireString(body.sourceUrl);

  if (!mint || !validateSolanaMint(mint)) {
    throw new HttpError(422, 'invalid_mint', 'Exact Solana mint is required');
  }
  if (!sourceTimeInput) {
    throw new HttpError(422, 'invalid_source_time', 'UTC source time is required');
  }
  const sourceTimeValidation = validateSourceTime(sourceTimeInput);
  if (!sourceTimeValidation.valid || !sourceTimeValidation.date) {
    throw new HttpError(422, 'invalid_source_time', sourceTimeValidation.reason ?? 'Invalid source time');
  }
  if (sourceUrl) {
    const urlValidation = validatePublicSourceUrl(sourceUrl);
    if (!urlValidation.valid) {
      throw new HttpError(422, 'unsafe_source_url', urlValidation.reason ?? 'Unsafe source URL');
    }
  }

  const payload = {
    mint,
    sourceTime: sourceTimeValidation.date,
    ...(sourceUrl ? { sourceUrl } : {})
  };
  const hash = payloadHash(payload);
  const idempotencyKeyHeader = request.headers['idempotency-key'];
  const idempotencyKey = Array.isArray(idempotencyKeyHeader) ? idempotencyKeyHeader[0] : idempotencyKeyHeader;
  if (idempotencyKey && idempotencyKey.length > 128) {
    throw new HttpError(422, 'invalid_idempotency_key', 'Idempotency key must be 128 characters or fewer');
  }

  const isDemo = mint === DEMO_MINT;
  const caseId = caseIdForPayload(mint, sourceTimeValidation.date, hash);
  const reportIds = isDemo
    ? caseId === DEMO_CASE_ID
      ? ['report-synthetic-24h-r1', 'report-synthetic-7d-r1']
      : [`report-${caseId}-24h-r1`, `report-${caseId}-7d-r1`]
    : [];
  const record: CaseRecord = {
    caseId,
    payloadHash: hash,
    mint,
    sourceTime: sourceTimeValidation.date,
    verificationType: 'manual',
    status: isDemo ? 'ready' : 'blocked',
    coverageNotes: isDemo
      ? ['Synthetic rehearsal case. It is labelled and must not be presented as live evidence.']
      : [
          'Live provider credentials or permitted historical range access are not configured. No wallet outcome has been fabricated.'
        ],
    reportIds,
    createdAt: new Date().toISOString(),
    ...(sourceUrl ? { sourceUrl } : {})
  };

  const result = await store.createCase(record, idempotencyKey);
  if (isDemo && result.created && caseId !== DEMO_CASE_ID) {
    const reports = buildDemoReports({
      caseId,
      sampleId: `${caseId}-sample-v1`,
      sourceTime: sourceTimeValidation.date,
      dayReportId: reportIds[0]!,
      weekReportId: reportIds[1]!
    });
    for (const report of reports) await store.saveReport(report);
  }

  sendJson(
    response,
    result.created ? 202 : 200,
    {
      case: result.record,
      statusPath: `/v1/cases/${result.record.caseId}`
    },
    config
  );
}

async function dispatch(
  request: IncomingMessage,
  response: ServerResponse,
  store: Store,
  config: ApiRuntimeConfig,
  correctionBuckets: Map<string, number[]>,
  ask: AskContext
): Promise<void> {
  const url = new URL(request.url ?? '/', 'http://localhost');
  const pathname = url.pathname;
  const method = request.method ?? 'GET';

  if (method === 'OPTIONS') {
    response.writeHead(204, {
      'access-control-allow-origin': config.publicWebOrigin,
      'access-control-allow-methods': 'GET,POST,OPTIONS',
      'access-control-allow-headers': 'content-type,idempotency-key',
      'access-control-max-age': '600'
    });
    response.end();
    return;
  }

  if (pathname === '/health' && method === 'GET') {
    sendJson(response, 200, { ok: true, service: 'whogotout-api', version: '0.1.0' }, config);
    return;
  }

  if (pathname === '/v1/cases' && method === 'POST') {
    await handleCreateCase(request, response, store, config);
    return;
  }

  if (pathname === '/v1/ask' && method === 'POST') {
    assertAskAllowed(request, ask);
    await handleAsk(request, response, await readJson(request), ask);
    return;
  }

  const segments = pathname.split('/').filter(Boolean).map(decodeURIComponent);
  if (segments[0] === 'v1' && segments[1] === 'cases' && segments.length === 3 && method === 'GET') {
    const record = await store.getCase(segments[2]!);
    if (!record) throw new HttpError(404, 'not_found', 'Case not found');
    const reports = [];
    for (const reportId of record.reportIds) {
      const report = await store.getReport(reportId);
      if (report) {
        reports.push({
          reportId: report.reportId,
          cutoffSeconds: report.cutoffSeconds,
          cutoffLabel: report.cutoffLabel,
          recoveredCount: report.recoveredCount,
          unresolvedCount: report.unresolvedCount
        });
      }
    }
    sendJson(response, 200, { ...record, reports }, config);
    return;
  }

  if (segments[0] === 'v1' && segments[1] === 'reports' && segments.length === 3 && method === 'GET') {
    const report = await store.getReport(segments[2]!);
    if (!report) throw new HttpError(404, 'not_found', 'Report not found');
    sendJson(response, 200, report, config);
    return;
  }

  if (segments[0] === 'v1' && segments[1] === 'reports' && segments.length === 5 && segments[3] === 'wallets' && method === 'GET') {
    const report = await store.getReport(segments[2]!);
    if (!report) throw new HttpError(404, 'not_found', 'Report not found');
    const wallet = report.wallets.find((row) => row.walletId === segments[4]);
    if (!wallet) throw new HttpError(404, 'not_found', 'Wallet not found');
    sendJson(response, 200, wallet, config);
    return;
  }

  if (segments[0] === 'v1' && segments[1] === 'reports' && segments.length === 4 && segments[3] === 'corrections' && method === 'POST') {
    const report = await store.getReport(segments[2]!);
    if (!report) throw new HttpError(404, 'not_found', 'Report not found');
    const remote = request.socket.remoteAddress ?? 'unknown';
    if (rateLimited(correctionBuckets, `${remote}:${report.reportId}`, Date.now())) {
      throw new HttpError(429, 'rate_limited', 'Correction intake is rate limited. Try again later.');
    }
    const body = await readJson(request);
    const correction = await store.addCorrection({
      reportId: report.reportId,
      reason: cleanText(body.reason, 'reason', 500),
      evidenceReference: cleanText(body.evidenceReference, 'evidenceReference', 500)
    });
    sendJson(response, 202, correction, config);
    return;
  }

  if (pathname.startsWith('/v1/') || pathname === '/v1') {
    throw new HttpError(404, 'not_found', 'API resource not found');
  }

  if ((method === 'GET' || method === 'HEAD') && config.serveStatic) {
    const served = await tryServeStatic(request, response, pathname);
    if (served) return;
  }

  throw new HttpError(404, 'not_found', 'Resource not found');
}

export function createApiServer(options: ApiServerOptions): Server {
  const correctionBuckets = new Map<string, number[]>();
  const ask: AskContext = {
    store: options.store,
    config: options.config,
    fetch: options.askFetch ?? fetch,
    allow: askRateLimiter(options.config.askPerMinute ?? 20).allow
  };
  const seeded = Promise.resolve().then(() => seedSyntheticDemo(options.store));
  return createServer((request, response) => {
    void seeded
      .then(() => dispatch(request, response, options.store, options.config, correctionBuckets, ask))
      .catch((error: unknown) => {
        if (error instanceof HttpError) {
          sendJson(response, error.status, errorBody(error.code, error.message), options.config);
          return;
        }
        if (error instanceof StoreError) {
          const status = error.code === 'idempotency_conflict' || error.code === 'case_id_conflict' ? 409 : 500;
          sendJson(response, status, errorBody(error.code, error.message), options.config);
          return;
        }
        if (!response.headersSent) {
          sendJson(response, 500, errorBody('internal_error', 'Internal server error'), options.config);
        } else {
          response.end();
        }
      });
  });
}

export function requestCorrelationId(): string {
  return randomUUID();
}
