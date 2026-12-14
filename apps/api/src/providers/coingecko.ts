import { redactSecretLikeText, validateSolanaMint } from '@whogotout/core';

export type FetchImplementation = typeof fetch;

export interface CoinGeckoClientOptions {
  apiKey: string;
  baseUrl: string;
  fetchImpl?: FetchImplementation | undefined;
  network?: string | undefined;
}

export interface TokenTradesRangeInput {
  mint: string;
  from: Date;
  to: Date;
  cursor?: string | undefined;
  perPage?: number | undefined;
}

const MAX_RANGE_MS = 30 * 24 * 60 * 60 * 1000;

export class ProviderError extends Error {
  status?: number | undefined;

  constructor(message: string, status?: number) {
    super(message);
    this.name = 'ProviderError';
    this.status = status;
  }
}

function isoOrUnixSeconds(date: Date): string {
  return Math.floor(date.getTime() / 1000).toString();
}

export class CoinGeckoClient {
  private readonly apiKey: string;
  private readonly baseUrl: string;
  private readonly fetchImpl: FetchImplementation;
  private readonly network: string;

  constructor(options: CoinGeckoClientOptions) {
    this.apiKey = options.apiKey;
    this.baseUrl = options.baseUrl.replace(/\/+$/, '');
    this.fetchImpl = options.fetchImpl ?? fetch;
    this.network = options.network ?? 'solana';
  }

  async tokenTradesRange(input: TokenTradesRangeInput): Promise<unknown> {
    if (!validateSolanaMint(input.mint)) {
      throw new ProviderError('Invalid Solana mint for token trade scan');
    }
    if (Number.isNaN(input.from.getTime()) || Number.isNaN(input.to.getTime())) {
      throw new ProviderError('Trade scan boundaries must be valid dates');
    }
    if (input.to.getTime() <= input.from.getTime()) {
      throw new ProviderError('Trade scan end must be after its start');
    }
    if (input.to.getTime() - input.from.getTime() > MAX_RANGE_MS) {
      throw new ProviderError('Trade scan range exceeds the CoinGecko 30-day limit');
    }
    if (input.to.getTime() > Date.now()) {
      throw new ProviderError('Trade scan end cannot be in the future');
    }

    const url = new URL(`${this.baseUrl}/onchain/networks/${this.network}/tokens/${input.mint}/trades/range`);
    url.searchParams.set('from', isoOrUnixSeconds(input.from));
    url.searchParams.set('to', isoOrUnixSeconds(input.to));
    url.searchParams.set('per_page', String(Math.min(Math.max(input.perPage ?? 300, 1), 300)));
    if (input.cursor) url.searchParams.set('cursor', input.cursor);

    let response: Response;
    try {
      response = await this.fetchImpl(url, {
        headers: {
          accept: 'application/json',
          'x-cg-pro-api-key': this.apiKey
        }
      });
    } catch (error) {
      const message = error instanceof Error ? error.message : 'network failure';
      throw new ProviderError(`CoinGecko request failed: ${redactSecretLikeText(message)}`);
    }

    if (!response.ok) {
      const retryAfter = response.headers.get('retry-after');
      const suffix = retryAfter ? ` Retry after ${retryAfter} seconds.` : '';
      throw new ProviderError(`CoinGecko request failed with HTTP ${response.status}.${suffix}`, response.status);
    }

    try {
      return await response.json();
    } catch {
      throw new ProviderError('CoinGecko returned malformed JSON');
    }
  }
}
