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

const API_BASE = import.meta.env.DEV ? '/api' : '';
const STATIC_DEMO = import.meta.env.VITE_STATIC_DEMO === 'true';
const DAY_REPORT_ID = 'report-synthetic-24h-r1';
const WEEK_REPORT_ID = 'report-synthetic-7d-r1';

/** Shared with the Ask client: where the API lives, and whether this is the static Pages build. */
export const apiBase = API_BASE;
export const isStaticDemo = STATIC_DEMO;

export interface CreateCaseResponse {
  case: {
    caseId: string;
    status: 'ready' | 'blocked' | 'processing';
    verificationType: 'manual' | 'verified';
    coverageNotes: string[];
    reportIds: string[];
  };
  statusPath: string;
}

export class ApiError extends Error {
  status?: number | undefined;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
  }
}

let offlineReports: Map<string, ReplayReport> | undefined;

function getOfflineReports(): Map<string, ReplayReport> {
  if (!offlineReports) {
    const wallets = normalizeDemoFixture(demoFixture);
    const common = {
      caseId: DEMO_CASE_ID,
      sampleId: DEMO_SAMPLE_ID,
      revision: 1,
      mint: DEMO_MINT,
      sourceTime: DEMO_SOURCE_TIME,
      verificationType: 'manual' as const,
      wallets,
      generatedAt: '2026-12-14T00:00:00.000Z'
    };
    offlineReports = new Map([
      [
        DAY_REPORT_ID,
        buildReplayReport({ ...common, reportId: DAY_REPORT_ID, cutoffSeconds: 86_400, cutoffLabel: '24 hours' })
      ],
      [
        WEEK_REPORT_ID,
        buildReplayReport({ ...common, reportId: WEEK_REPORT_ID, cutoffSeconds: 604_800, cutoffLabel: '7 days' })
      ]
    ]);
  }
  return offlineReports;
}

async function parseJson(response: Response): Promise<unknown> {
  try {
    return await response.json();
  } catch {
    throw new ApiError('The API returned malformed JSON', response.status);
  }
}

function offlineDemoCase(): CreateCaseResponse {
  return {
    case: {
      caseId: DEMO_CASE_ID,
      status: 'ready',
      verificationType: 'manual',
      coverageNotes: ['Offline synthetic rehearsal fallback.'],
      reportIds: [DAY_REPORT_ID, WEEK_REPORT_ID]
    },
    statusPath: `/v1/cases/${DEMO_CASE_ID}`
  };
}

export async function fetchReport(reportId: string): Promise<ReplayReport> {
  if (!STATIC_DEMO) {
    try {
      const response = await fetch(`${API_BASE}/v1/reports/${encodeURIComponent(reportId)}`);
      if (response.ok) return (await parseJson(response)) as ReplayReport;
      if (!getOfflineReports().has(reportId)) {
        throw new ApiError('Report not found', response.status);
      }
    } catch (error) {
      if (!getOfflineReports().has(reportId)) throw error;
    }
  }

  const offline = getOfflineReports().get(reportId);
  if (!offline) throw new ApiError('Report not found', 404);
  return offline;
}

export async function createCase(payload: { mint: string; sourceTime: string; sourceUrl?: string }): Promise<CreateCaseResponse> {
  if (STATIC_DEMO && payload.mint === DEMO_MINT) return offlineDemoCase();
  try {
    const response = await fetch(`${API_BASE}/v1/cases`, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify(payload)
    });
    const body = (await parseJson(response)) as CreateCaseResponse & { error?: { message?: string } };
    if (!response.ok) {
      throw new ApiError(body.error?.message ?? 'Case creation failed', response.status);
    }
    return body;
  } catch (error) {
    if (payload.mint !== DEMO_MINT) throw error;
    return offlineDemoCase();
  }
}

export const demoReportIds = {
  day: DAY_REPORT_ID,
  week: WEEK_REPORT_ID
};
