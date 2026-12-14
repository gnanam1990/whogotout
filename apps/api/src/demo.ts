import { createHash } from 'node:crypto';
import {
  DEMO_CASE_ID,
  DEMO_MINT,
  DEMO_SAMPLE_ID,
  DEMO_SOURCE_TIME,
  buildReplayReport,
  demoFixture,
  normalizeDemoFixture,
  type ReplayReport
} from '@whogotout/core';
import type { CaseRecord, Store } from './store.js';

export const DAY_REPORT_ID = 'report-synthetic-24h-r1';
export const WEEK_REPORT_ID = 'report-synthetic-7d-r1';
const DEMO_GENERATED_AT = '2026-12-14T00:00:00.000Z';

export function buildDemoReports(options?: {
  caseId?: string;
  sampleId?: string;
  sourceTime?: string;
  dayReportId?: string;
  weekReportId?: string;
}): ReplayReport[] {
  const wallets = normalizeDemoFixture(demoFixture);
  const caseId = options?.caseId ?? DEMO_CASE_ID;
  const sampleId = options?.sampleId ?? DEMO_SAMPLE_ID;
  const sourceTime = options?.sourceTime ?? DEMO_SOURCE_TIME;
  const common = {
    caseId,
    sampleId,
    revision: 1,
    mint: DEMO_MINT,
    sourceTime,
    verificationType: 'manual' as const,
    wallets,
    generatedAt: DEMO_GENERATED_AT
  };

  return [
    buildReplayReport({
      ...common,
      reportId: options?.dayReportId ?? DAY_REPORT_ID,
      cutoffSeconds: 86_400,
      cutoffLabel: '24 hours'
    }),
    buildReplayReport({
      ...common,
      reportId: options?.weekReportId ?? WEEK_REPORT_ID,
      cutoffSeconds: 604_800,
      cutoffLabel: '7 days'
    })
  ];
}

export function demoPayloadHash(): string {
  return createHash('sha256')
    .update(JSON.stringify({ mint: DEMO_MINT, sourceTime: DEMO_SOURCE_TIME }))
    .digest('hex');
}

export function demoCaseRecord(payloadHash: string, now = new Date()): CaseRecord {
  return {
    caseId: DEMO_CASE_ID,
    payloadHash,
    mint: DEMO_MINT,
    sourceTime: DEMO_SOURCE_TIME,
    verificationType: 'manual',
    status: 'ready',
    coverageNotes: ['Synthetic rehearsal case. It is labelled and must not be presented as live evidence.'],
    reportIds: [DAY_REPORT_ID, WEEK_REPORT_ID],
    createdAt: now.toISOString()
  };
}

export async function seedSyntheticDemo(store: Store): Promise<void> {
  const seed = demoCaseRecord(demoPayloadHash());
  await store.createCase(seed, 'seed-synthetic-demo');
  for (const report of buildDemoReports()) {
    await store.saveReport(report);
  }
}
