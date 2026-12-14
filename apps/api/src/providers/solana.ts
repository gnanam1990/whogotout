import { redactSecretLikeText } from '@whogotout/core';
import type { FetchImplementation } from './coingecko.js';
import { ProviderError } from './coingecko.js';

export interface SolanaRpcClientOptions {
  endpoint: string;
  fetchImpl?: FetchImplementation | undefined;
}

export class SolanaRpcClient {
  private readonly endpoint: string;
  private readonly fetchImpl: FetchImplementation;

  constructor(options: SolanaRpcClientOptions) {
    this.endpoint = options.endpoint;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async getTransaction(signature: string): Promise<unknown | null> {
    const body = {
      jsonrpc: '2.0',
      id: 1,
      method: 'getTransaction',
      params: [
        signature,
        {
          encoding: 'jsonParsed',
          commitment: 'finalized',
          maxSupportedTransactionVersion: 0
        }
      ]
    };

    let response: Response;
    try {
      response = await this.fetchImpl(this.endpoint, {
        method: 'POST',
        headers: {
          accept: 'application/json',
          'content-type': 'application/json'
        },
        body: JSON.stringify(body)
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'network failure';
      throw new ProviderError(`Solana RPC request failed: ${redactSecretLikeText(message)}`);
    }

    if (!response.ok) {
      throw new ProviderError(`Solana RPC request failed with HTTP ${response.status}`, response.status);
    }

    const payload: unknown = await response.json();
    if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
      throw new ProviderError('Solana RPC returned malformed JSON');
    }
    const result = (payload as { result?: unknown }).result;
    return result ?? null;
  }
}
