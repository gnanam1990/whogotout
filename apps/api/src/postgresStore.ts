import { randomUUID } from 'node:crypto';
import { Pool } from 'pg';
import type { ReplayReport } from '@whogotout/core';
import { StoreError, type CaseRecord, type CorrectionRecord, type Store } from './store.js';

interface CaseRow {
  case_id: string;
  payload_hash: string;
  idempotency_key: string | null;
  mint: string;
  source_time: Date;
  source_url: string | null;
  verification_type: CaseRecord['verificationType'];
  status: CaseRecord['status'];
  coverage_notes: string[];
  report_ids: string[];
  created_at: Date;
}

function caseFromRow(row: CaseRow): CaseRecord {
  return {
    caseId: row.case_id,
    payloadHash: row.payload_hash,
    mint: row.mint,
    sourceTime: row.source_time.toISOString(),
    verificationType: row.verification_type,
    status: row.status,
    coverageNotes: row.coverage_notes,
    reportIds: row.report_ids,
    createdAt: row.created_at.toISOString(),
    ...(row.source_url ? { sourceUrl: row.source_url } : {}),
    ...(row.idempotency_key ? { idempotencyKey: row.idempotency_key } : {})
  };
}

export class PostgresStore implements Store {
  private readonly pool: Pool;

  constructor(databaseUrl: string) {
    this.pool = new Pool({ connectionString: databaseUrl });
  }

  async init(): Promise<void> {
    await this.pool.query(`
      CREATE TABLE IF NOT EXISTS cases (
        case_id text PRIMARY KEY,
        payload_hash text NOT NULL,
        idempotency_key text,
        mint text NOT NULL,
        source_time timestamptz NOT NULL,
        source_url text,
        verification_type text NOT NULL,
        status text NOT NULL,
        coverage_notes jsonb NOT NULL,
        report_ids jsonb NOT NULL,
        created_at timestamptz NOT NULL
      );
      CREATE UNIQUE INDEX IF NOT EXISTS cases_idempotency_key_unique
        ON cases (idempotency_key)
        WHERE idempotency_key IS NOT NULL;
      CREATE TABLE IF NOT EXISTS reports (
        report_id text PRIMARY KEY,
        case_id text NOT NULL REFERENCES cases(case_id),
        report_json jsonb NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
      CREATE TABLE IF NOT EXISTS corrections (
        correction_id text PRIMARY KEY,
        report_id text NOT NULL REFERENCES reports(report_id),
        reason text NOT NULL,
        evidence_reference text NOT NULL,
        status text NOT NULL,
        created_at timestamptz NOT NULL DEFAULT now()
      );
    `);
  }

  private async getCaseByKey(idempotencyKey: string): Promise<CaseRecord | undefined> {
    const result = await this.pool.query<CaseRow>('SELECT * FROM cases WHERE idempotency_key = $1', [idempotencyKey]);
    return result.rows[0] ? caseFromRow(result.rows[0]) : undefined;
  }

  async createCase(record: CaseRecord, idempotencyKey?: string): Promise<{ record: CaseRecord; created: boolean }> {
    if (idempotencyKey) {
      const existing = await this.getCaseByKey(idempotencyKey);
      if (existing) {
        if (existing.payloadHash !== record.payloadHash) {
          throw new StoreError('idempotency_conflict', 'Idempotency key was reused with a different payload');
        }
        return { record: existing, created: false };
      }
    }

    try {
      const result = await this.pool.query(
        `INSERT INTO cases (
          case_id, payload_hash, idempotency_key, mint, source_time, source_url,
          verification_type, status, coverage_notes, report_ids, created_at
        ) VALUES ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11)
        ON CONFLICT (case_id) DO NOTHING`,
        [
          record.caseId,
          record.payloadHash,
          idempotencyKey ?? null,
          record.mint,
          record.sourceTime,
          record.sourceUrl ?? null,
          record.verificationType,
          record.status,
          JSON.stringify(record.coverageNotes),
          JSON.stringify(record.reportIds),
          record.createdAt
        ]
      );
      if (result.rowCount === 1) {
        return { record: { ...record, ...(idempotencyKey ? { idempotencyKey } : {}) }, created: true };
      }
    } catch (error) {
      const code = (error as { code?: string }).code;
      if (code !== '23505') throw error;
    }

    const existing = (await this.getCase(record.caseId)) ?? (idempotencyKey ? await this.getCaseByKey(idempotencyKey) : undefined);
    if (!existing) throw new StoreError('store_inconsistent', 'Case insert conflict could not be reconciled');
    if (existing.payloadHash !== record.payloadHash) {
      throw new StoreError(
        idempotencyKey ? 'idempotency_conflict' : 'case_id_conflict',
        'Conflicting payload for an existing case or idempotency key'
      );
    }
    return { record: existing, created: false };
  }

  async getCase(caseId: string): Promise<CaseRecord | undefined> {
    const result = await this.pool.query<CaseRow>('SELECT * FROM cases WHERE case_id = $1', [caseId]);
    return result.rows[0] ? caseFromRow(result.rows[0]) : undefined;
  }

  async saveReport(report: ReplayReport): Promise<void> {
    await this.pool.query(
      'INSERT INTO reports (report_id, case_id, report_json) VALUES ($1,$2,$3) ON CONFLICT (report_id) DO NOTHING',
      [report.reportId, report.caseId, JSON.stringify(report)]
    );
  }

  async getReport(reportId: string): Promise<ReplayReport | undefined> {
    const result = await this.pool.query<{ report_json: ReplayReport }>(
      'SELECT report_json FROM reports WHERE report_id = $1',
      [reportId]
    );
    return result.rows[0]?.report_json;
  }

  async addCorrection(input: { reportId: string; reason: string; evidenceReference: string }): Promise<CorrectionRecord> {
    const correction: CorrectionRecord = {
      correctionId: randomUUID(),
      reportId: input.reportId,
      reason: input.reason,
      evidenceReference: input.evidenceReference,
      status: 'pending_review',
      createdAt: new Date().toISOString()
    };
    await this.pool.query(
      'INSERT INTO corrections (correction_id, report_id, reason, evidence_reference, status, created_at) VALUES ($1,$2,$3,$4,$5,$6)',
      [correction.correctionId, correction.reportId, correction.reason, correction.evidenceReference, correction.status, correction.createdAt]
    );
    return correction;
  }

  async close(): Promise<void> {
    await this.pool.end();
  }
}
