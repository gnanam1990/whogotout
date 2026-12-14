import { describe, expect, it } from 'vitest';
import { CoinGeckoClient, SolanaRpcClient } from '../src/index.js';

describe('provider adapters', () => {
  it('keeps CoinGecko credentials out of error messages', async () => {
    const client = new CoinGeckoClient({
      apiKey: 'secret-coingecko-key-123456789',
      baseUrl: 'https://example.invalid',
      fetchImpl: async () => {
        throw new Error('connect failed secret-coingecko-key-123456789');
      }
    });

    let thrown: unknown;
    try {
      await client.tokenTradesRange({
        mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        from: new Date('2026-12-01T00:00:00Z'),
        to: new Date('2026-12-01T00:30:00Z')
      });
    } catch (error) {
      thrown = error;
    }

    expect(thrown).toBeInstanceOf(Error);
    expect((thrown as Error).message).not.toContain('secret-coingecko-key-123456789');
  });

  it('constructs the documented CoinGecko trades-range URL from the API root', async () => {
    let requestedUrl = '';
    const client = new CoinGeckoClient({
      apiKey: 'secret',
      baseUrl: 'https://pro-api.coingecko.com/api/v3',
      fetchImpl: async (url) => {
        requestedUrl = String(url);
        return new Response('{}', { status: 200, headers: { 'content-type': 'application/json' } });
      }
    });

    await client.tokenTradesRange({
      mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
      from: new Date('2026-12-01T00:00:00Z'),
      to: new Date('2026-12-01T00:30:00Z'),
      cursor: 'cursor-1',
      perPage: 300
    });

    expect(requestedUrl).toContain('https://pro-api.coingecko.com/api/v3/onchain/networks/solana/tokens/EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v/trades/range');
    expect(requestedUrl).toContain('cursor=cursor-1');
    expect(requestedUrl).not.toContain('/onchain/networks/solana/onchain/');
  });

  it('rejects future CoinGecko ranges before making a request', async () => {
    let called = false;
    const client = new CoinGeckoClient({
      apiKey: 'secret',
      baseUrl: 'https://example.invalid',
      fetchImpl: async () => {
        called = true;
        return new Response('{}');
      }
    });
    const future = new Date(Date.now() + 60 * 60 * 1000);

    await expect(
      client.tokenTradesRange({
        mint: 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v',
        from: new Date('2026-12-01T00:00:00Z'),
        to: future
      })
    ).rejects.toThrow(/future/i);
    expect(called).toBe(false);
  });

  it('sends Solana RPC requests without inventing transaction evidence', async () => {
    const client = new SolanaRpcClient({
      endpoint: 'https://example.invalid',
      fetchImpl: async (_url, init) => {
        const body = JSON.parse(String(init?.body));
        expect(body.method).toBe('getTransaction');
        return new Response(JSON.stringify({ jsonrpc: '2.0', id: 1, result: null }), {
          status: 200,
          headers: { 'content-type': 'application/json' }
        });
      }
    });

    await expect(client.getTransaction('missing-signature')).resolves.toBeNull();
  });
});
