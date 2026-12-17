import path from 'node:path';
import { pathToFileURL } from 'node:url';
import { loadConfig, type ApiRuntimeConfig } from './config.js';
import { createApiServer } from './server.js';
import { JsonFileStore, MemoryStore, type Store } from './store.js';
import { PostgresStore } from './postgresStore.js';

export * from './ask.js';
export * from './config.js';
export * from './demo.js';
export * from './errors.js';
export * from './postgresStore.js';
export * from './providers/coingecko.js';
export * from './providers/solana.js';
export * from './server.js';
export * from './static.js';
export * from './store.js';

export async function createStore(config: ApiRuntimeConfig): Promise<Store> {
  const kind = config.storeKind ?? (config.databaseUrl ? 'postgres' : 'memory');
  if (kind === 'postgres') {
    if (!config.databaseUrl) throw new Error('DATABASE_URL is required when WHOGOTOUT_STORE=postgres');
    const store = new PostgresStore(config.databaseUrl);
    await store.init();
    return store;
  }
  if (kind === 'file' || kind === 'json') {
    return new JsonFileStore(config.storeFile ?? path.resolve(process.cwd(), 'apps/api/data/whogotout-store.json'));
  }
  return new MemoryStore();
}

async function startIfMain(): Promise<void> {
  const config = loadConfig();
  const store = await createStore(config);
  const server = createApiServer({ store, config });
  server.listen(config.port, '0.0.0.0', () => {
    console.log(`WhoGotOut API listening on http://127.0.0.1:${config.port}`);
  });

  const shutdown = async () => {
    server.close();
    await store.close?.();
  };
  process.once('SIGINT', () => void shutdown());
  process.once('SIGTERM', () => void shutdown());
}

const invokedPath = process.argv[1] ? pathToFileURL(path.resolve(process.argv[1])).href : '';
if (import.meta.url === invokedPath) {
  void startIfMain().catch((error: unknown) => {
    console.error(error instanceof Error ? error.message : error);
    process.exitCode = 1;
  });
}
