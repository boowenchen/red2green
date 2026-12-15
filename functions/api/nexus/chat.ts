import {
  FIREWORKS_INFERENCE_ORIGINS,
  SESSION_AFFINITY_REGEX,
  buildCorsHeaders,
  handleOptionsPreflight,
  jsonError,
  readBodyTextWithLimit,
  validateNexusKey,
  validateOriginOrReject,
  type FunctionsEnv,
} from '../_shared';

const MAX_CHAT_BODY_BYTES = 128 * 1024; // 128 KB hard cap (v2.1 §5.3)
const MAX_TOKENS_CAP = 4096;

interface PagesContext {
  request: Request;
  env: FunctionsEnv;
}

export const onRequestOptions = ({ request, env }: PagesContext): Response => {
  return handleOptionsPreflight(request, env);
};

export const onRequestPost = async ({ request, env }: PagesContext): Promise<Response> => {
  const originReject = validateOriginOrReject(request, env);
  if (originReject) return originReject;
  const origin = request.headers.get('Origin');

  const keyCheck = validateNexusKey(request);
  if (!keyCheck.ok) {
    return jsonError(401, keyCheck.error, origin, env);
  }

  const bodyRead = await readBodyTextWithLimit(request, MAX_CHAT_BODY_BYTES);
  if (!bodyRead.ok) {
    return jsonError(bodyRead.status, bodyRead.error, origin, env);
  }

  let parsedBody: Record<string, unknown>;
  try {
    const raw = JSON.parse(bodyRead.text);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return jsonError(400, 'Request body must be a JSON object.', origin, env);
    }
    parsedBody = raw as Record<string, unknown>;
  } catch {
    return jsonError(400, 'Malformed JSON request body.', origin, env);
  }

  if (!Array.isArray(parsedBody.messages) || parsedBody.messages.length === 0) {
    return jsonError(400, 'messages array is required.', origin, env);
  }

  // Static region allowlist mapping — NEVER concatenate user input into upstream URL
  const rawRegion = (request.headers.get('X-Fireworks-Region') || 'global').toLowerCase().trim();
  const regionKey: 'global' | 'us' = rawRegion === 'us' ? 'us' : 'global';
  const upstreamUrl = `${FIREWORKS_INFERENCE_ORIGINS[regionKey]}/inference/v1/chat/completions`;

  // Strict outbound body allowlist (locks model: "auto", stream: true, include_usage: true)
  const rawMaxTokens = Number(parsedBody.max_tokens);
  const clampedMaxTokens =
    Number.isFinite(rawMaxTokens) && rawMaxTokens > 0
      ? Math.min(Math.floor(rawMaxTokens), MAX_TOKENS_CAP)
      : 1024;

  const outboundBody: Record<string, unknown> = {
    model: 'auto',
    stream: true,
    stream_options: { include_usage: true },
    messages: parsedBody.messages,
    max_tokens: clampedMaxTokens,
  };

  if (typeof parsedBody.temperature === 'number' && Number.isFinite(parsedBody.temperature)) {
    outboundBody.temperature = Math.min(Math.max(parsedBody.temperature, 0), 2);
  }
  if (
    typeof parsedBody.reasoning_effort === 'string' &&
    ['low', 'medium', 'high'].includes(parsedBody.reasoning_effort)
  ) {
    outboundBody.reasoning_effort = parsedBody.reasoning_effort;
  }
  if (
    typeof parsedBody.prompt_cache_key === 'string' &&
    SESSION_AFFINITY_REGEX.test(parsedBody.prompt_cache_key)
  ) {
    outboundBody.prompt_cache_key = parsedBody.prompt_cache_key;
  }
  if (
    parsedBody.response_format &&
    typeof parsedBody.response_format === 'object' &&
    !Array.isArray(parsedBody.response_format)
  ) {
    outboundBody.response_format = parsedBody.response_format;
  }

  // Allowlist outbound headers ONLY — explicitly never forwards x-openai-api-key, x-anthropic-api-key, x-api-key, Cookie
  const upstreamHeaders = new Headers();
  upstreamHeaders.set('Authorization', `Bearer ${keyCheck.key}`);
  upstreamHeaders.set('Content-Type', 'application/json');
  upstreamHeaders.set('Accept', 'text/event-stream');

  const affinity = request.headers.get('x-session-affinity')?.trim();
  if (affinity && SESSION_AFFINITY_REGEX.test(affinity)) {
    upstreamHeaders.set('x-session-affinity', affinity);
  }

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl, {
      method: 'POST',
      headers: upstreamHeaders,
      body: JSON.stringify(outboundBody),
      signal: request.signal,
    });
  } catch (err) {
    const msg = err instanceof Error ? err.message : 'Upstream fetch failed';
    return jsonError(502, `Fireworks Nexus upstream unreachable: ${msg}`, origin, env);
  }

  // Zero-Copy SSE pass-through (v2.1 §5.3 — keeps CF Workers CPU < 0.5ms, never touches upstream.body)
  const safeResponseHeaders = buildCorsHeaders(origin, env);
  safeResponseHeaders.set(
    'Content-Type',
    upstream.headers.get('Content-Type') || 'text/event-stream; charset=utf-8'
  );
  safeResponseHeaders.set('Cache-Control', 'no-store');
  safeResponseHeaders.set('X-Accel-Buffering', 'no');

  const passthroughHeaders = [
    'x-request-id',
    'retry-after',
    'x-firerouter-served-model',
    'x-firerouter-trace-id',
    'fireworks-prompt-tokens',
    'fireworks-cached-prompt-tokens',
  ];
  for (const h of passthroughHeaders) {
    const v = upstream.headers.get(h);
    if (v) safeResponseHeaders.set(h, v);
  }
  safeResponseHeaders.set('Access-Control-Expose-Headers', passthroughHeaders.join(', '));

  return new Response(upstream.body, {
    status: upstream.status,
    headers: safeResponseHeaders,
  });
};
