export interface ApiRuntimeConfig {
  port: number;
  publicWebOrigin: string;
  serveStatic: boolean;
  environment: string;
  databaseUrl?: string | undefined;
  storeKind?: string | undefined;
  storeFile?: string | undefined;
  coinGeckoApiKey?: string | undefined;
  coinGeckoApiBase?: string | undefined;
  solanaRpcUrl?: string | undefined;
  /** "live" asks the model to pick components; anything else streams the code-built replay. */
  askMode?: 'live' | 'replay' | undefined;
  thesysApiKey?: string | undefined;
  modelName?: string | undefined;
  modelBaseUrl?: string | undefined;
  modelTimeoutMs?: number | undefined;
  /** Pause between replay lines, so the screen visibly streams in. */
  askDelayMs?: number | undefined;
  askPerMinute?: number | undefined;
}

function positiveInt(value: string | undefined, fallback: number): number {
  const parsed = Number.parseInt(value ?? '', 10);
  return Number.isFinite(parsed) && parsed >= 0 ? parsed : fallback;
}

export function loadConfig(env: NodeJS.ProcessEnv = process.env): ApiRuntimeConfig {
  return {
    port: Number.parseInt(env.PORT ?? '8787', 10),
    publicWebOrigin: env.PUBLIC_WEB_ORIGIN ?? 'http://localhost:5173',
    serveStatic: (env.WHOGOTOUT_SERVE_STATIC ?? 'true') !== 'false',
    environment: env.NODE_ENV ?? 'development',
    ...(env.DATABASE_URL ? { databaseUrl: env.DATABASE_URL } : {}),
    ...(env.WHOGOTOUT_STORE ? { storeKind: env.WHOGOTOUT_STORE } : {}),
    ...(env.WHOGOTOUT_STORE_FILE ? { storeFile: env.WHOGOTOUT_STORE_FILE } : {}),
    ...(env.COINGECKO_API_KEY ? { coinGeckoApiKey: env.COINGECKO_API_KEY } : {}),
    ...(env.COINGECKO_API_BASE ? { coinGeckoApiBase: env.COINGECKO_API_BASE } : {}),
    ...(env.SOLANA_RPC_URL ? { solanaRpcUrl: env.SOLANA_RPC_URL } : {}),
    askMode: env.WHOGOTOUT_ASK_MODE === 'live' ? 'live' : 'replay',
    ...(env.THESYS_API_KEY ? { thesysApiKey: env.THESYS_API_KEY } : {}),
    ...(env.MODEL_NAME ? { modelName: env.MODEL_NAME } : {}),
    modelBaseUrl: env.MODEL_BASE_URL ?? 'https://api.thesys.dev/v1',
    modelTimeoutMs: positiveInt(env.MODEL_TIMEOUT_MS, 20_000),
    askDelayMs: positiveInt(env.WHOGOTOUT_ASK_DELAY_MS, 60),
    askPerMinute: positiveInt(env.WHOGOTOUT_ASK_PER_MINUTE, 20)
  };
}
