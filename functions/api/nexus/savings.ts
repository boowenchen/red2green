import {
  buildCorsHeaders,
  handleOptionsPreflight,
  jsonError,
  readBodyTextWithLimit,
  validateNexusKey,
  validateOriginOrReject,
  type FunctionsEnv,
} from '../_shared';

const MAX_SAVINGS_BODY_BYTES = 16 * 1024; // 16 KB hard cap (v2.1 §5.3)
const ACCOUNT_ID_REGEX = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/i;

const ALLOWED_BASELINES: Record<string, { provider: string; id: string }> = {
  'PROVIDER_ANTHROPIC:claude-opus-5-5': {
    provider: 'PROVIDER_ANTHROPIC',
    id: 'claude-opus-5-5',
  },
  'PROVIDER_OPENAI:gpt-6-sol': {
    provider: 'PROVIDER_OPENAI',
    id: 'gpt-6-sol',
  },
};

interface UtcDateObj {
  year: number;
  month: number;
  day: number;
}

function parseUtcDate(obj: unknown): { ok: true; date: UtcDateObj; ms: number } | { ok: false } {
  if (!obj || typeof obj !== 'object') return { ok: false };
  const d = obj as Record<string, unknown>;
  const year = Number(d.year);
  const month = Number(d.month);
  const day = Number(d.day);
  if (
    !Number.isInteger(year) ||
    !Number.isInteger(month) ||
    !Number.isInteger(day) ||
    year < 2024 ||
    year > 2035 ||
    month < 1 ||
    month > 12 ||
    day < 1 ||
    day > 31
  ) {
    return { ok: false };
  }
  const dt = new Date(Date.UTC(year, month - 1, day));
  if (dt.getUTCFullYear() !== year || dt.getUTCMonth() !== month - 1 || dt.getUTCDate() !== day) {
    return { ok: false };
  }
  return { ok: true, date: { year, month, day }, ms: dt.getTime() };
}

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

  const bodyRead = await readBodyTextWithLimit(request, MAX_SAVINGS_BODY_BYTES);
  if (!bodyRead.ok) {
    return jsonError(bodyRead.status, bodyRead.error, origin, env);
  }

  let parsed: Record<string, unknown>;
  try {
    const raw = JSON.parse(bodyRead.text);
    if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
      return jsonError(400, 'Request body must be a JSON object.', origin, env);
    }
    parsed = raw as Record<string, unknown>;
  } catch {
    return jsonError(400, 'Malformed JSON request body.', origin, env);
  }

  const accountId = typeof parsed.accountId === 'string' ? parsed.accountId.trim() : '';
  if (!ACCOUNT_ID_REGEX.test(accountId)) {
    return jsonError(400, 'Invalid Fireworks accountId format.', origin, env);
  }

  // Construct URL and verify pathname strictly matches expected pattern (prevents path traversal)
  const upstreamUrl = new URL(
    `https://api.fireworks.ai/v1/accounts/${accountId}/usageSavings:query`
  );
  if (upstreamUrl.pathname !== `/v1/accounts/${accountId}/usageSavings:query`) {
    return jsonError(400, 'Account ID failed canonical path verification.', origin, env);
  }

  const start = parseUtcDate(parsed.startDate);
  const end = parseUtcDate(parsed.endDate);
  if (!start.ok || !end.ok) {
    return jsonError(400, 'Valid UTC startDate and endDate ({ year, month, day }) are required.', origin, env);
  }
  const diffDays = (end.ms - start.ms) / 86_400_000;
  if (diffDays <= 0 || diffDays > 92) {
    return jsonError(400, 'Date range must satisfy endDate > startDate and span <= 92 days.', origin, env);
  }

  // Paired baseline allowlist
  const rawBaseline = parsed.baseline as Record<string, unknown> | undefined;
  const baselineKey =
    rawBaseline && typeof rawBaseline.provider === 'string' && typeof rawBaseline.id === 'string'
      ? `${rawBaseline.provider}:${rawBaseline.id}`
      : 'PROVIDER_ANTHROPIC:claude-opus-5-5';
  const baseline = ALLOWED_BASELINES[baselineKey];
  if (!baseline) {
    return jsonError(
      400,
      'Unsupported baseline pair. Use PROVIDER_ANTHROPIC:claude-opus-5-5 or PROVIDER_OPENAI:gpt-6-sol.',
      origin,
      env
    );
  }

  const outboundPayload = {
    startDate: start.date,
    endDate: end.date,
    scope: 'SELF',
    fireworksOnly: true,
    groupBy: ['MODEL'],
    baseline,
  };

  let upstream: Response;
  try {
    upstream = await fetch(upstreamUrl.toString(), {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${keyCheck.key}`,
        'Content-Type': 'application/json',
        Accept: 'application/json',
      },
      body: JSON.stringify(outboundPayload),
      signal: request.signal,
    });
  } catch (err) {
    return jsonError(
      502,
      `Failed to contact Fireworks Usage Savings API: ${err instanceof Error ? err.message : String(err)}`,
      origin,
      env
    );
  }

  const headers = buildCorsHeaders(origin, env);
  headers.set('Content-Type', upstream.headers.get('Content-Type') || 'application/json; charset=utf-8');
  headers.set('Cache-Control', 'no-store');
  return new Response(upstream.body, { status: upstream.status, headers });
};
