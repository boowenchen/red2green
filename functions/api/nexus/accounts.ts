import {
  buildCorsHeaders,
  handleOptionsPreflight,
  jsonError,
  validateNexusKey,
  validateOriginOrReject,
  type FunctionsEnv,
} from '../_shared';

interface PagesContext {
  request: Request;
  env: FunctionsEnv;
}

export const onRequestOptions = ({ request, env }: PagesContext): Response => {
  return handleOptionsPreflight(request, env);
};

export const onRequestGet = async ({ request, env }: PagesContext): Promise<Response> => {
  const originReject = validateOriginOrReject(request, env);
  if (originReject) return originReject;
  const origin = request.headers.get('Origin');

  const keyCheck = validateNexusKey(request);
  if (!keyCheck.ok) {
    return jsonError(401, keyCheck.error, origin, env);
  }

  let upstream: Response;
  try {
    upstream = await fetch('https://api.fireworks.ai/v1/accounts', {
      method: 'GET',
      headers: {
        Authorization: `Bearer ${keyCheck.key}`,
        Accept: 'application/json',
      },
      signal: request.signal,
    });
  } catch (err) {
    return jsonError(
      502,
      `Failed to contact Fireworks Accounts API: ${err instanceof Error ? err.message : String(err)}`,
      origin,
      env
    );
  }

  const headers = buildCorsHeaders(origin, env);
  headers.set('Content-Type', upstream.headers.get('Content-Type') || 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(upstream.body, { status: upstream.status, headers });
};
