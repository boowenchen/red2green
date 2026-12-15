import {
  buildCorsHeaders,
  handleOptionsPreflight,
  jsonError,
  validateOriginOrReject,
  type FunctionsEnv,
} from './_shared';

const MAX_RAW_FILE_BYTES = 102_400; // 100 KB hard cap (v2.1 §5.3)
const ALLOWED_EXT_REGEX = /\.(ts|tsx|js|jsx|mjs|cjs)$/i;

interface PagesContext {
  request: Request;
  env: FunctionsEnv;
}

export function validateGithubRawTargetUrl(rawParam: string | null): { ok: true; url: string } | { ok: false; error: string } {
  if (!rawParam || !rawParam.trim()) {
    return { ok: false, error: 'Missing required `url` query parameter.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(rawParam.trim());
  } catch {
    return { ok: false, error: 'Invalid URL syntax.' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only HTTPS protocol is allowed.' };
  }
  if (parsed.hostname !== 'raw.githubusercontent.com') {
    return { ok: false, error: 'Only raw.githubusercontent.com host is permitted.' };
  }
  if (parsed.port || parsed.username || parsed.password || parsed.search || parsed.hash) {
    return { ok: false, error: 'Ports, credentials, query strings, and fragments are forbidden.' };
  }

  const rawSegments = parsed.pathname.split('/').filter(Boolean);
  if (rawSegments.length < 4) {
    return { ok: false, error: 'Path must contain at least 4 segments (/{owner}/{repo}/{ref}/{file}).' };
  }

  for (const seg of rawSegments) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(seg);
    } catch {
      return { ok: false, error: 'Malformed percent-encoding in URL path.' };
    }
    if (!decoded || decoded === '.' || decoded === '..' || decoded.includes('/') || decoded.includes('\\')) {
      return { ok: false, error: 'Path traversal segments are forbidden.' };
    }
  }

  const lastSegment = decodeURIComponent(rawSegments[rawSegments.length - 1]);
  if (!ALLOWED_EXT_REGEX.test(lastSegment)) {
    return { ok: false, error: 'Only JS/TS source extensions (.ts, .tsx, .js, .jsx, .mjs, .cjs) are allowed.' };
  }

  return { ok: true, url: parsed.toString() };
}

export const onRequestOptions = ({ request, env }: PagesContext): Response => {
  return handleOptionsPreflight(request, env);
};

export const onRequestGet = async ({ request, env }: PagesContext): Promise<Response> => {
  const originReject = validateOriginOrReject(request, env);
  if (originReject) return originReject;
  const origin = request.headers.get('Origin');

  const reqUrl = new URL(request.url);
  const check = validateGithubRawTargetUrl(reqUrl.searchParams.get('url'));
  if (!check.ok) {
    return jsonError(400, check.error, origin, env);
  }

  let upstream: Response;
  try {
    upstream = await fetch(check.url, {
      method: 'GET',
      redirect: 'error',
      headers: {
        Accept: 'text/plain; charset=utf-8',
        'User-Agent': 'Red2Green-Sandbox-Fetcher/1.0',
      },
      signal: request.signal,
    });
  } catch (err) {
    return jsonError(
      502,
      `Upstream fetch blocked or failed (redirects are forbidden): ${err instanceof Error ? err.message : String(err)}`,
      origin,
      env
    );
  }

  if (!upstream.ok) {
    return jsonError(upstream.status, `GitHub Raw returned HTTP ${upstream.status}.`, origin, env);
  }
  if (!upstream.body) {
    return jsonError(502, 'GitHub Raw returned an empty body.', origin, env);
  }

  const reader = upstream.body.getReader();
  const chunks: Uint8Array[] = [];
  let totalBytes = 0;

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    totalBytes += value.byteLength;
    if (totalBytes > MAX_RAW_FILE_BYTES) {
      await reader.cancel().catch(() => {});
      return jsonError(413, 'File exceeds 100 KB (102,400 bytes) maximum limit.', origin, env);
    }
    chunks.push(value);
  }

  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const c of chunks) {
    merged.set(c, offset);
    offset += c.byteLength;
  }

  // Binary file detection: reject if first 512 bytes contain NUL byte (0x00)
  const inspectLen = Math.min(merged.byteLength, 512);
  for (let i = 0; i < inspectLen; i++) {
    if (merged[i] === 0) {
      return jsonError(415, 'Binary content detected (NUL byte in header); only UTF-8 text source files are accepted.', origin, env);
    }
  }

  const headers = buildCorsHeaders(origin, env);
  headers.set('Content-Type', 'text/plain; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(merged, { status: 200, headers });
};
