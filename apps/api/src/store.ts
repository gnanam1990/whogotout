import { existsSync, mkdirSync, readFileSync, renameSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { ReplayReport, VerificationType } from '@whogotout/core';

export type CaseStatus = 'processing' | 'ready' | 'blocked';

export interface CaseRecord {
  caseId: string;
  payloadHash: string;
  mint: string;
  sourceTime: string;
  verificationType: VerificationType;
  status: CaseStatus;
  coverageNotes: string[];
  reportIds: string[];
  createdAt: string;
  sourceUrl?: string | undefined;
  idempotencyKey?: string | undefined;
}

export interface CorrectionRecord {
  correctionId: string;
  reportId: string;
  reason: string;
  evidenceReference: string;
  status: 'pending_review';
  createdAt: string;
}

export interface Store {
  init?(): Promise<void>;
  createCase(record: CaseRecord, idempotencyKey?: string): Promise<{ record: CaseRecord; created: boolean }>;
  getCase(caseId: string): Promise<CaseRecord | undefined>;
  saveReport(report: ReplayReport): Promise<void>;
  getReport(reportId: string): Promise<ReplayReport | undefined>;
  addCorrection(input: { reportId: string; reason: string; evidenceReference: string }): Promise<CorrectionRecord>;
  close?(): Promise<void>;
}

export class StoreError extends Error {
  code: string;

  constructor(code: string, message: string) {
    super(message);
    this.name = 'StoreError';
    this.code = code;
  }
}

interface StoreSnapshot {
  cases: CaseRecord[];
  reports: ReplayReport[];
  corrections: CorrectionRecord[];
}

export class MemoryStore implements Store {
  protected cases = new Map<string, CaseRecord>();
  protected idempotencyKeys = new Map<string, string>();
  protected reports = new Map<string, ReplayReport>();
  protected corrections = new Map<string, CorrectionRecord>();

  async createCase(record: CaseRecord, idempotencyKey?: string): Promise<{ record: CaseRecord; created: boolean }> {
    if (idempotencyKey) {
      const existingCaseId = this.idempotencyKeys.get(idempotencyKey);
      if (existingCaseId) {
        const existing = this.cases.get(existingCaseId);
        if (!existing) throw new StoreError('store_inconsistent', 'Idempotency key references a missing case');
        if (existing.payloadHash !== record.payloadHash) {
          throw new StoreError('idempotency_conflict', 'Idempotency key was reused with a different payload');
        }
        return { record: existing, created: false };
      }
    }

    const existingById = this.cases.get(record.caseId);
    if (existingById) {
      if (existingById.payloadHash !== record.payloadHash) {
        throw new StoreError('case_id_conflict', 'Case ID collision with a different payload');
      }
      if (idempotencyKey) {
        this.idempotencyKeys.set(idempotencyKey, existingById.caseId);
        existingById.idempotencyKey = idempotencyKey;
      }
      return { record: existingById, created: false };
    }

    const stored = { ...record, ...(idempotencyKey ? { idempotencyKey } : {}) };
    this.cases.set(record.caseId, stored);
    if (idempotencyKey) {
      this.idempotencyKeys.set(idempotencyKey, record.caseId);
    }
    return { record: stored, created: true };
  }

  async getCase(caseId: string): Promise<CaseRecord | undefined> {
    const record = this.cases.get(caseId);
    return record ? structuredClone(record) : undefined;
  }

  async saveReport(report: ReplayReport): Promise<void> {
    if (!this.reports.has(report.reportId)) {
      this.reports.set(report.reportId, structuredClone(report));
    }
  }

  async getReport(reportId: string): Promise<ReplayReport | undefined> {
    const report = this.reports.get(reportId);
    return report ? structuredClone(report) : undefined;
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
    this.corrections.set(correction.correctionId, correction);
    return correction;
  }

  snapshot(): StoreSnapshot {
    return {
      cases: [...this.cases.values()].map((record) => structuredClone(record)),
      reports: [...this.reports.values()].map((report) => structuredClone(report)),
      corrections: [...this.corrections.values()].map((correction) => structuredClone(correction))
    };
  }

  restore(snapshot: StoreSnapshot): void {
    this.cases.clear();
    this.idempotencyKeys.clear();
    this.reports.clear();
    this.corrections.clear();
    for (const record of snapshot.cases) {
      this.cases.set(record.caseId, structuredClone(record));
      if (record.idempotencyKey) this.idempotencyKeys.set(record.idempotencyKey, record.caseId);
    }
    for (const report of snapshot.reports) this.reports.set(report.reportId, structuredClone(report));
    for (const correction of snapshot.corrections) this.corrections.set(correction.correctionId, structuredClone(correction));
  }
}

export class JsonFileStore extends MemoryStore {
  private readonly filePath: string;

  constructor(filePath: string) {
    super();
    this.filePath = filePath;
    if (existsSync(filePath)) {
      const raw = readFileSync(filePath, 'utf8');
      if (raw.trim()) {
        this.restore(JSON.parse(raw) as StoreSnapshot);
      }
    }
  }

  private persist(): void {
    mkdirSync(path.dirname(this.filePath), { recursive: true });
    const temporary = `${this.filePath}.tmp`;
    writeFileSync(temporary, `${JSON.stringify(this.snapshot(), null, 2)}\n`, 'utf8');
    renameSync(temporary, this.filePath);
  }

  override async createCase(record: CaseRecord, idempotencyKey?: string): Promise<{ record: CaseRecord; created: boolean }> {
    const result = await super.createCase(record, idempotencyKey);
    this.persist();
    return result;
  }

  override async saveReport(report: ReplayReport): Promise<void> {
    await super.saveReport(report);
    this.persist();
  }

  override async addCorrection(input: { reportId: string; reason: string; evidenceReference: string }): Promise<CorrectionRecord> {
    const correction = await super.addCorrection(input);
    this.persist();
    return correction;
  }
}
