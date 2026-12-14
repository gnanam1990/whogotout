import { mkdtemp, rm } from 'node:fs/promises';
import os from 'node:os';
import path from 'node:path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEMO_MINT } from '@whogotout/core';
import { createStore, JsonFileStore, type CaseRecord } from '../src/index.js';

const tempDirs: string[] = [];

afterEach(async () => {
  await Promise.all(tempDirs.splice(0).map((directory) => rm(directory, { recursive: true, force: true })));
});

function caseRecord(caseId: string, payloadHash = 'hash'): CaseRecord {
  return {
    caseId,
    payloadHash,
    mint: DEMO_MINT,
    sourceTime: '2026-12-01T00:00:00.000Z',
    verificationType: 'manual',
    status: 'ready',
    coverageNotes: [],
    reportIds: [],
    createdAt: '2026-12-14T00:00:00.000Z'
  };
}

describe('stores', () => {
  it('persists cases in JSON storage without duplicating idempotent records', async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'whogotout-store-'));
    tempDirs.push(directory);
    const file = path.join(directory, 'store.json');
    const first = new JsonFileStore(file);
    const created = await first.createCase(caseRecord('case-a'), 'idem-a');
    expect(created.created).toBe(true);

    const repeat = await first.createCase(caseRecord('case-a'), 'idem-a');
    expect(repeat.created).toBe(false);
    expect(repeat.record.caseId).toBe('case-a');

    const second = new JsonFileStore(file);
    expect(await second.getCase('case-a')).toMatchObject({ caseId: 'case-a' });
  });

  it('detects idempotency payload conflicts', async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'whogotout-store-'));
    tempDirs.push(directory);
    const store = new JsonFileStore(path.join(directory, 'store.json'));
    await store.createCase(caseRecord('case-a', 'hash-a'), 'idem-a');

    await expect(store.createCase(caseRecord('case-b', 'hash-b'), 'idem-a')).rejects.toMatchObject({
      code: 'idempotency_conflict'
    });
  });

  it('accepts json as a documented file-store alias', async () => {
    const directory = await mkdtemp(path.join(os.tmpdir(), 'whogotout-store-'));
    tempDirs.push(directory);
    const store = await createStore({
      port: 8787,
      publicWebOrigin: 'http://localhost:5173',
      serveStatic: false,
      environment: 'test',
      storeKind: 'json',
      storeFile: path.join(directory, 'store.json')
    });

    expect(store).toBeInstanceOf(JsonFileStore);
  });
});
