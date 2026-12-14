import { readFile, stat } from 'node:fs/promises';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import type { IncomingMessage, ServerResponse } from 'node:http';

const moduleDirectory = path.dirname(fileURLToPath(import.meta.url));
const staticRoot = path.resolve(moduleDirectory, '../../web/dist');

const MIME_TYPES: Record<string, string> = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'text/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.svg': 'image/svg+xml',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.ico': 'image/x-icon',
  '.map': 'application/json; charset=utf-8',
  '.woff2': 'font/woff2'
};

function staticHeaders(filePath: string): Record<string, string> {
  const extension = path.extname(filePath).toLowerCase();
  const isHtml = extension === '.html';
  return {
    'content-type': MIME_TYPES[extension] ?? 'application/octet-stream',
    'cache-control': isHtml ? 'no-cache' : 'public, max-age=31536000, immutable',
    'x-content-type-options': 'nosniff',
    'referrer-policy': 'no-referrer',
    'content-security-policy': "default-src 'self'; script-src 'self'; style-src 'self'; img-src 'self' data:; connect-src 'self'; font-src 'self'; object-src 'none'; frame-ancestors 'none'; base-uri 'self'"
  };
}

async function readStaticFile(filePath: string): Promise<Buffer | undefined> {
  try {
    const fileStat = await stat(filePath);
    if (!fileStat.isFile()) return undefined;
    return await readFile(filePath);
  } catch {
    return undefined;
  }
}

export async function tryServeStatic(
  _request: IncomingMessage,
  response: ServerResponse,
  pathname: string,
  root = staticRoot
): Promise<boolean> {
  let decoded: string;
  try {
    decoded = decodeURIComponent(pathname);
  } catch {
    return false;
  }

  const candidate = decoded === '/' ? 'index.html' : decoded.replace(/^\/+/, '');
  const normalized = path.normalize(candidate);
  const absolute = path.resolve(root, normalized);
  const rootWithSeparator = `${path.resolve(root)}${path.sep}`;
  if (!absolute.startsWith(rootWithSeparator) && absolute !== path.resolve(root)) {
    return false;
  }

  let filePath = absolute;
  let contents = await readStaticFile(filePath);
  if (!contents && !path.extname(candidate)) {
    filePath = path.resolve(root, 'index.html');
    contents = await readStaticFile(filePath);
  }
  if (!contents) return false;

  response.writeHead(200, staticHeaders(filePath));
  response.end(contents);
  return true;
}
