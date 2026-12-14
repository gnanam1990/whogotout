import { describe, expect, it } from 'vitest';
import {
  redactSecretLikeText,
  validatePublicSourceUrl,
  validateSolanaMint,
  validateSourceTime
} from '@whogotout/core';

describe('input and fetch security', () => {
  it('accepts only base58-looking Solana mints of the expected length', () => {
    expect(validateSolanaMint('11111111111111111111111111111111')).toBe(true);
    expect(validateSolanaMint('EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v')).toBe(true);
    expect(validateSolanaMint('not a mint')).toBe(false);
    expect(validateSolanaMint('0OIl00000000000000000000000000000000')).toBe(false);
    expect(validateSolanaMint('short')).toBe(false);
  });

  it('rejects future source times and malformed timestamps', () => {
    const now = new Date('2026-12-14T12:00:00.000Z');
    expect(validateSourceTime('2026-12-01T00:00:00.000Z', now).valid).toBe(true);
    expect(validateSourceTime('2026-12-15T00:00:00.000Z', now).valid).toBe(false);
    expect(validateSourceTime('yesterday-ish', now).valid).toBe(false);
  });

  it('T33 rejects private network URLs, credentials, non-HTTPS schemes, and unsupported hosts', () => {
    const cases = [
      'http://x.com/post/1',
      'https://localhost:8080/admin',
      'https://127.0.0.1/post',
      'https://10.0.0.4/post',
      'https://172.16.0.10/post',
      'https://192.168.1.10/post',
      'https://user:password@x.com/post',
      'https://evil.example/post'
    ];

    for (const value of cases) {
      expect(validatePublicSourceUrl(value).valid, value).toBe(false);
    }
  });

  it('accepts supported public post hosts and normalizes the URL', () => {
    const result = validatePublicSourceUrl('https://x.com/someone/status/123?ref=abc');
    expect(result.valid).toBe(true);
    expect(result.normalizedUrl).toContain('https://x.com/');
  });

  it('redacts common secret material from diagnostics', () => {
    const redacted = redactSecretLikeText('failed with key x-apikey_12345678901234567890 and bearer abcdef1234567890');
    expect(redacted).not.toContain('x-apikey_12345678901234567890');
    expect(redacted).not.toContain('abcdef1234567890');
    expect(redacted).toContain('[redacted]');
  });
});
