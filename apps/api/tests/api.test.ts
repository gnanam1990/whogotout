import type { AddressInfo } from 'node:net';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import type { Server } from 'node:http';
import { DEMO_MINT } from '@whogotout/core';
import { createApiServer, MemoryStore } from '../src/index.js';

const DEMO_CASE_ID = 'case-synthetic-rehearsal-v1';
const DAY_REPORT_ID = 'report-synthetic-24h-r1';

let server: Server | undefined;
let baseUrl = '';

async function startServer(store = new MemoryStore()) {
  server = createApiServer({
    store,
    config: {
      port: 0,
      publicWebOrigin: 'http://localhost:5173',
      serveStatic: false,
      environment: 'test'
    }
  });
  await new Promise<void>((resolve) => {
    server!.listen(0, '127.0.0.1', resolve);
  });
  const address = server.address() as AddressInfo;
  baseUrl = `http://127.0.0.1:${address.port}`;
}

async function stopServer() {
  if (!server) return;
  await new Promise<void>((resolve, reject) => {
    server!.close((error) => (error ? reject(error) : resolve()));
  });
  server = undefined;
}

async function json(path: string, init?: RequestInit) {
  const response = await fetch(`${baseUrl}${path}`, init);
  return {
    status: response.status,
    body: await response.json(),
    headers: response.headers
  };
}

beforeEach(async () => {
  await startServer();
});

afterEach(async () => {
  await stopServer();
});

describe('WhoGotOut API', () => {
  it('serves a health check', async () => {
    const result = await json('/health');
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({ ok: true, service: 'whogotout-api' });
  });

  it('serves the seeded synthetic case with immutable report links', async () => {
    const result = await json(`/v1/cases/${DEMO_CASE_ID}`);
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      caseId: DEMO_CASE_ID,
      mint: DEMO_MINT,
      verificationType: 'manual',
      status: 'ready'
    });
    expect(result.body.reports).toHaveLength(2);
    expect(result.body.reports.map((report: { cutoffLabel: string }) => report.cutoffLabel)).toEqual([
      '24 hours',
      '7 days'
    ]);
  });

  it('serves the immutable 24-hour report with published denominator and unknown count', async () => {
    const result = await json(`/v1/reports/${DAY_REPORT_ID}`);
    expect(result.status).toBe(200);
    expect(result.body).toMatchObject({
      reportId: DAY_REPORT_ID,
      cutoffSeconds: 86_400,
      recoveredCount: 22,
      closedProfitCount: 12,
      unresolvedCount: 10
    });
    expect(result.body.sample.size).toBe(100);
    expect(result.body.coverage.evidenceLabels.join(' ')).toMatch(/synthetic/i);
    expect(result.body.sources.map((source: { label: string }) => source.label).join(' ')).toMatch(/CoinGecko/i);
  });

  it('serves wallet accounting evidence including exact cumulative amounts', async () => {
    const result = await json(`/v1/reports/${DAY_REPORT_ID}/wallets/W051`);
    expect(result.status).toBe(200);
    expect(result.body.walletId).toBe('W051');
    expect(result.body.accounting.state).toBe('open_recovered');
    expect(result.body.explanation).toContain('Sales have returned');
    expect(result.body.accounting.events.length).toBeGreaterThan(0);
    expect(result.body.accounting.events[0]).toHaveProperty('signature');
  });

  it('creates a manual demo case idempotently and preserves manual provenance', async () => {
    const payload = {
      mint: DEMO_MINT,
      sourceTime: '2026-12-01T00:00:00.000Z'
    };
    const first = await json('/v1/cases', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': 'manual-demo-1' },
      body: JSON.stringify(payload)
    });
    expect([200, 202]).toContain(first.status);
    expect(first.body.case.verificationType).toBe('manual');
    expect(first.body.statusPath).toBe(`/v1/cases/${first.body.case.caseId}`);

    const repeat = await json('/v1/cases', {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': 'manual-demo-1' },
      body: JSON.stringify(payload)
    });
    expect(repeat.status).toBe(200);
    expect(repeat.body.case.caseId).toBe(first.body.case.caseId);
  });

  it('returns 409 when an idempotency key is reused with a different payload', async () => {
    const init = {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'idempotency-key': 'conflict-key' },
      body: JSON.stringify({ mint: DEMO_MINT, sourceTime: '2026-12-01T00:00:00.000Z' })
    };
    const first = await json('/v1/cases', init);
    expect([200, 202]).toContain(first.status);

    const conflict = await json('/v1/cases', {
      ...init,
      body: JSON.stringify({ mint: DEMO_MINT, sourceTime: '2026-12-02T00:00:00.000Z' })
    });
    expect(conflict.status).toBe(409);
    expect(conflict.body.error.code).toBe('idempotency_conflict');
  });

  it('rejects invalid mints and future source times with 422', async () => {
    const badMint = await json('/v1/cases', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mint: 'bad mint', sourceTime: '2026-12-01T00:00:00.000Z' })
    });
    expect(badMint.status).toBe(422);

    const future = await json('/v1/cases', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ mint: DEMO_MINT, sourceTime: '2999-01-01T00:00:00.000Z' })
    });
    expect(future.status).toBe(422);
    expect(future.body.error.code).toBe('invalid_source_time');
  });

  it('T33 rejects private network source URLs rather than fetching them', async () => {
    const result = await json('/v1/cases', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        sourceUrl: 'https://127.0.0.1/private/post',
        mint: DEMO_MINT,
        sourceTime: '2026-12-01T00:00:00.000Z'
      })
    });
    expect(result.status).toBe(422);
    expect(result.body.error.code).toBe('unsafe_source_url');
  });

  it('does not fabricate live results for non-demo mints when provider credentials are absent', async () => {
    const result = await json('/v1/cases', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        sourceTime: '2026-12-01T00:00:00.000Z'
      })
    });
    expect(result.status).toBe(202);
    expect(result.body.case.status).toBe('blocked');
    expect(result.body.case.coverageNotes.join(' ')).toMatch(/credentials|provider/i);
    expect(result.body.case.reportIds).toEqual([]);
  });

  it('accepts correction notices without mutating the published report', async () => {
    const before = await json(`/v1/reports/${DAY_REPORT_ID}`);
    expect(before.status).toBe(200);

    const correction = await json(`/v1/reports/${DAY_REPORT_ID}/corrections`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ reason: 'Evidence discrepancy', evidenceReference: 'https://solscan.io/tx/example' })
    });
    expect(correction.status).toBe(202);
    expect(correction.body.status).toBe('pending_review');

    const after = await json(`/v1/reports/${DAY_REPORT_ID}`);
    expect(after.body).toEqual(before.body);
  });

  it('rate-limits correction intake', async () => {
    let lastStatus = 0;
    for (let index = 0; index < 7; index += 1) {
      const result = await json(`/v1/reports/${DAY_REPORT_ID}/corrections`, {
        method: 'POST',
        headers: { 'content-type': 'application/json' },
        body: JSON.stringify({ reason: `Correction ${index}`, evidenceReference: `ref-${index}` })
      });
      lastStatus = result.status;
    }
    expect(lastStatus).toBe(429);
  });

  it('returns a stable error shape for missing resources', async () => {
    const result = await json('/v1/reports/not-found');
    expect(result.status).toBe(404);
    expect(result.body).toEqual({
      error: {
        code: 'not_found',
        message: 'Report not found'
      }
    });
  });
});
