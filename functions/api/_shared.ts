export interface FunctionsEnv {
  ALLOW_LOCALHOST_CORS?: string;
}

const STATIC_ALLOWED_ORIGINS = new Set([
  'https://red2green.sidecoo.com',
  'https://red2green.pages.dev',
]);

const PREVIEW_ORIGIN_REGEX = /^https:\/\/[a-z0-9-]+\.red2green\.pages\.dev$/i;
const LOCALHOST_ORIGIN_REGEX = /^http:\/\/(?:localhost|127\.0\.0\.1)(?::\d{1,5})?$/i;

export const NEXUS_KEY_REGEX = /^[A-Za-z0-9._-]{16,256}$/;
export const SESSION_AFFINITY_REGEX = /^[A-Za-z0-9:_-]{1,128}$/;

export const FIREWORKS_INFERENCE_ORIGINS: Record<'global' | 'us', string> = {
  global: 'https://api.fireworks.ai',
  us: 'https://us.api.fireworks.ai',
};

export const STRIPPED_INBOUND_HEADERS = [
  'x-openai-api-key',
  'x-anthropic-api-key',
  'x-api-key',
  'x-fireworks-api-key',
  'cookie',
] as const;

export function isAllowedCorsOrigin(origin: string | null, env?: FunctionsEnv): boolean {
  if (!origin) return true; // Same-origin or non-browser request without Origin header
  if (STATIC_ALLOWED_ORIGINS.has(origin)) return true;
  if (PREVIEW_ORIGIN_REGEX.test(origin)) return true;
  if (env?.ALLOW_LOCALHOST_CORS === 'true' && LOCALHOST_ORIGIN_REGEX.test(origin)) {
    return true;
  }
  return false;
}

export function buildCorsHeaders(origin: string | null, env?: FunctionsEnv): Headers {
  const headers = new Headers();
  headers.set('Vary', 'Origin');
  headers.set('X-Content-Type-Options', 'nosniff');
  if (origin && isAllowedCorsOrigin(origin, env)) {
    headers.set('Access-Control-Allow-Origin', origin);
  }
  return headers;
}

export function handleOptionsPreflight(request: Request, env?: FunctionsEnv): Response {
  const origin = request.headers.get('Origin');
  if (origin && !isAllowedCorsOrigin(origin, env)) {
    return jsonError(403, 'Origin not allowed by CORS policy.', null, env);
  }
  const headers = buildCorsHeaders(origin, env);
  headers.set('Access-Control-Allow-Methods', 'GET, POST, OPTIONS');
  headers.set(
    'Access-Control-Allow-Headers',
    'Content-Type, X-Nexus-Key, X-Fireworks-Region, x-session-affinity'
  );
  headers.set('Access-Control-Max-Age', '86400');
  return new Response(null, { status: 204, headers });
}

export function validateOriginOrReject(request: Request, env?: FunctionsEnv): Response | null {
  const origin = request.headers.get('Origin');
  if (origin && !isAllowedCorsOrigin(origin, env)) {
    return jsonError(403, 'Origin not allowed by CORS policy.', null, env);
  }
  return null;
}

export function validateNexusKey(request: Request): { ok: true; key: string } | { ok: false; error: string } {
  const key = request.headers.get('X-Nexus-Key')?.trim() || '';
  if (!key || !NEXUS_KEY_REGEX.test(key)) {
    return { ok: false, error: 'Missing or malformed X-Nexus-Key header.' };
  }
  return { ok: true, key };
}

export function jsonError(
  status: number,
  message: string,
  origin: string | null,
  env?: FunctionsEnv
): Response {
  const headers = buildCorsHeaders(origin, env);
  headers.set('Content-Type', 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(JSON.stringify({ error: message }), { status, headers });
}

export async function readBodyTextWithLimit(
  request: Request,
  maxBytes: number
): Promise<{ ok: true; text: string } | { ok: false; status: 413 | 400; error: string }> {
  const contentLengthHeader = request.headers.get('Content-Length');
  if (contentLengthHeader) {
    const declared = Number(contentLengthHeader);
    if (Number.isFinite(declared) && declared > maxBytes) {
      return { ok: false, status: 413, error: `Request body exceeds ${maxBytes} byte limit.` };
    }
  }

  if (!request.body) {
    return { ok: false, status: 400, error: 'Empty request body.' };
  }

  const reader = request.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    total += value.byteLength;
    if (total > maxBytes) {
      await reader.cancel().catch(() => {});
      return { ok: false, status: 413, error: `Request body exceeds ${maxBytes} byte limit.` };
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(total);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }

  return { ok: true, text: new TextDecoder().decode(merged) };
}
