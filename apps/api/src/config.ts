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
    ...(env.SOLANA_RPC_URL ? { solanaRpcUrl: env.SOLANA_RPC_URL } : {})
  };
}
