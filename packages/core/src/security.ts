const BASE58_MINT = /^[1-9A-HJ-NP-Za-km-z]{32,44}$/;
const DEFAULT_ALLOWED_HOSTS = ['x.com', 'twitter.com', 't.me', 'telegram.me'];

export function validateSolanaMint(value: string): boolean {
  return BASE58_MINT.test(value.trim());
}

export function validateSourceTime(
  value: string,
  now: Date = new Date()
): { valid: boolean; reason?: string | undefined; date?: string | undefined } {
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) {
    return { valid: false, reason: 'Malformed UTC timestamp' };
  }
  if (date.getTime() > now.getTime() + 60_000) {
    return { valid: false, reason: 'Source time cannot be in the future' };
  }
  if (date.getUTCFullYear() < 2020) {
    return { valid: false, reason: 'Source time is outside supported Solana history' };
  }
  return { valid: true, date: date.toISOString() };
}

function hostnameIsIpLiteral(hostname: string): boolean {
  const host = hostname.replace(/^\[|\]$/g, '');
  if (/^\d+\.\d+\.\d+\.\d+$/.test(host)) return true;
  return host.includes(':');
}

function hostMatches(host: string, allowedHost: string): boolean {
  return host === allowedHost || host.endsWith(`.${allowedHost}`);
}

export function validatePublicSourceUrl(
  value: string,
  allowedHosts: readonly string[] = DEFAULT_ALLOWED_HOSTS
): { valid: boolean; reason?: string | undefined; normalizedUrl?: string | undefined } {
  let url: URL;
  try {
    url = new URL(value.trim());
  } catch {
    return { valid: false, reason: 'Malformed URL' };
  }

  if (url.protocol !== 'https:') {
    return { valid: false, reason: 'Only HTTPS source URLs are supported' };
  }
  if (url.username || url.password) {
    return { valid: false, reason: 'URLs with embedded credentials are rejected' };
  }

  const host = url.hostname.replace(/\.$/, '').toLowerCase();
  if (host === 'localhost' || host.endsWith('.localhost') || host.endsWith('.local') || hostnameIsIpLiteral(host)) {
    return { valid: false, reason: 'Private or literal-network destinations are rejected' };
  }
  if (!allowedHosts.some((allowedHost) => hostMatches(host, allowedHost.toLowerCase()))) {
    return { valid: false, reason: 'Unsupported source host' };
  }

  url.hash = '';
  return { valid: true, normalizedUrl: url.toString() };
}

export function validateRedirectUrl(
  value: string,
  allowedHosts: readonly string[] = DEFAULT_ALLOWED_HOSTS
): ReturnType<typeof validatePublicSourceUrl> {
  return validatePublicSourceUrl(value, allowedHosts);
}

export function redactSecretLikeText(input: string): string {
  return input
    .replace(/(bearer\s+)[A-Za-z0-9._~-]{8,}/gi, '$1[redacted]')
    .replace(/(api[-_ ]?key\s*[:=]\s*)[A-Za-z0-9._~-]{8,}/gi, '$1[redacted]')
    .replace(/\b[A-Za-z0-9][A-Za-z0-9_~-]{19,}\b/g, '[redacted]');
}
