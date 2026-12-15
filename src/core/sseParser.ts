import type { FireworksRegion, TurnTelemetry, WaveStage, ProbeCategory } from '../types/red2green';
import { assertOpenWeightModel, normalizeModelId } from './openWeightGuard';
import { estimateTurnCostUsd } from './savings';

export interface NexusChatRequestParams {
  apiKey?: string;
  region?: FireworksRegion;
  endpointUrl?: string;
  sessionAffinity: string;
  systemPrompt: string;
  userPrompt: string;
  maxTokens: number;
  reasoningEffort?: 'low' | 'medium' | 'high';
  temperature?: number;
  responseFormatJson?: boolean;
  turnId: string;
  wave: WaveStage;
  label: string;
  probeCategory?: ProbeCategory;
  signal?: AbortSignal;
  onTelemetryUpdate?: (telemetry: TurnTelemetry) => void;
  onContentDelta?: (delta: string) => void;
}

export interface NexusChatResult {
  content: string;
  reasoning: string;
  telemetry: TurnTelemetry;
  circuitBroken: boolean;
  circuitBreakerReason?: string;
}

interface RawSseChunk {
  id?: string;
  model?: string;
  choices?: Array<{
    index?: number;
    delta?: {
      content?: string | null;
      reasoning_content?: string | null;
    };
    finish_reason?: string | null;
  }>;
  usage?: {
    prompt_tokens?: number;
    completion_tokens?: number;
    total_tokens?: number;
    prompt_tokens_details?: {
      cached_tokens?: number;
    };
    completion_tokens_details?: {
      reasoning_tokens?: number;
    };
    cost_details?: {
      total_cost?: number;
    };
  };
}

export interface ParsedSseStreamResult {
  content: string;
  reasoning: string;
  servedModel: string;
  promptTokens: number;
  completionTokens: number;
  reasoningTokens: number;
  cachedTokens: number;
  ttftMs: number;
  ttfaMs: number;
  totalMs: number;
  tps: number;
  circuitBroken: boolean;
  circuitBreakerReason?: string;
  reportedCostUsd?: number;
}

/**
 * Parses an SSE ReadableStream following Fireworks Nexus v2.1 rules:
 * - Reads until `[DONE]` without exiting early on `finish_reason != null` (captures trailing `choices: []` usage chunk).
 * - Measures TTFT from first non-empty `delta.reasoning_content || delta.content` and TTFA from first `delta.content`.
 * - Computes TPS = completion_tokens / ((t_last_token - t_first_any_token) / 1000).
 * - Runs per-chunk Open-Weight closed-model circuit breaker on every `chunk.model`.
 */
export async function parseFireworksSseStream(
  body: ReadableStream<Uint8Array>,
  options: {
    tRequestStart: number;
    headerServedModel?: string | null;
    headerCachedTokens?: number;
    headerPromptTokens?: number;
    now?: () => number;
    onChunkTelemetry?: (partial: {
      servedModel: string;
      ttftMs: number;
      ttfaMs: number;
      approxTokens: number;
      tps: number;
    }) => void;
    onContentDelta?: (delta: string) => void;
  }
): Promise<ParsedSseStreamResult> {
  const now = options.now ?? (() => performance.now());
  const reader = body.getReader();
  const decoder = new TextDecoder();

  let buffer = '';
  let content = '';
  let reasoning = '';
  let servedModel = normalizeModelId(options.headerServedModel);

  // Header pre-check for closed-weight model
  if (servedModel) {
    const check = assertOpenWeightModel(servedModel);
    if (!check.ok) {
      await reader.cancel().catch(() => {});
      return {
        content: '',
        reasoning: '',
        servedModel: check.normalizedModel,
        promptTokens: 0,
        completionTokens: 0,
        reasoningTokens: 0,
        cachedTokens: 0,
        ttftMs: 0,
        ttfaMs: 0,
        totalMs: Math.max(1, Math.round(now() - options.tRequestStart)),
        tps: 0,
        circuitBroken: true,
        circuitBreakerReason: check.reason,
      };
    }
  }

  let tFirstAnyToken: number | null = null;
  let tFirstContentToken: number | null = null;
  let tLastToken: number | null = null;
  let approxDeltaCount = 0;

  let promptTokens = options.headerPromptTokens ?? 0;
  let completionTokens = 0;
  let reasoningTokens = 0;
  let cachedTokens = options.headerCachedTokens ?? 0;
  let reportedCostUsd: number | undefined;

  let circuitBroken = false;
  let circuitBreakerReason: string | undefined;

  const processDataLine = (dataPayload: string): boolean => {
    const trimmed = dataPayload.trim();
    if (!trimmed) return false;
    if (trimmed === '[DONE]') return true;

    let chunk: RawSseChunk;
    try {
      chunk = JSON.parse(trimmed) as RawSseChunk;
    } catch {
      return false;
    }

    if (chunk.model) {
      const check = assertOpenWeightModel(chunk.model);
      servedModel = check.normalizedModel || servedModel;
      if (!check.ok) {
        circuitBroken = true;
        circuitBreakerReason = check.reason;
        return true;
      }
    }

    const choice = Array.isArray(chunk.choices) && chunk.choices.length > 0 ? chunk.choices[0] : null;
    if (choice && choice.delta) {
      const rDelta = choice.delta.reasoning_content ?? '';
      const cDelta = choice.delta.content ?? '';
      const hasAny = rDelta.length > 0 || cDelta.length > 0;
      const tNow = now();

      if (hasAny) {
        if (tFirstAnyToken === null) tFirstAnyToken = tNow;
        tLastToken = tNow;
        approxDeltaCount += 1;
      }
      if (rDelta) {
        reasoning += rDelta;
      }
      if (cDelta) {
        if (tFirstContentToken === null) tFirstContentToken = tNow;
        content += cDelta;
        options.onContentDelta?.(cDelta);
      }

      if (hasAny && options.onChunkTelemetry && tFirstAnyToken !== null) {
        const elapsedSec = Math.max(0.05, (tNow - tFirstAnyToken) / 1000);
        options.onChunkTelemetry({
          servedModel: servedModel || 'nexus/auto',
          ttftMs: Math.max(1, Math.round(tFirstAnyToken - options.tRequestStart)),
          ttfaMs:
            tFirstContentToken !== null
              ? Math.max(1, Math.round(tFirstContentToken - options.tRequestStart))
              : 0,
          approxTokens: approxDeltaCount,
          tps: Math.round(approxDeltaCount / elapsedSec),
        });
      }
    }

    // Trailing `choices: []` usage chunk (or inline usage)
    if (chunk.usage) {
      if (typeof chunk.usage.prompt_tokens === 'number') {
        promptTokens = chunk.usage.prompt_tokens;
      }
      if (typeof chunk.usage.completion_tokens === 'number') {
        completionTokens = chunk.usage.completion_tokens;
      }
      if (typeof chunk.usage.prompt_tokens_details?.cached_tokens === 'number') {
        cachedTokens = chunk.usage.prompt_tokens_details.cached_tokens;
      }
      if (typeof chunk.usage.completion_tokens_details?.reasoning_tokens === 'number') {
        reasoningTokens = chunk.usage.completion_tokens_details.reasoning_tokens;
      }
      if (typeof chunk.usage.cost_details?.total_cost === 'number') {
        reportedCostUsd = chunk.usage.cost_details.total_cost;
      }
    }

    return false;
  };

  let doneSeen = false;
  while (!doneSeen) {
    const { value, done } = await reader.read();
    if (done) break;
    buffer += decoder.decode(value, { stream: true });

    let nlIdx = buffer.indexOf('\n');
    while (nlIdx !== -1) {
      const line = buffer.slice(0, nlIdx).replace(/\r$/, '');
      buffer = buffer.slice(nlIdx + 1);
      if (line.startsWith('data:')) {
        const shouldStop = processDataLine(line.slice(5));
        if (shouldStop) {
          doneSeen = true;
          if (circuitBroken) {
            await reader.cancel().catch(() => {});
          }
          break;
        }
      }
      nlIdx = buffer.indexOf('\n');
    }
  }

  // Flush trailing buffer
  if (!doneSeen && buffer.trim().startsWith('data:')) {
    processDataLine(buffer.trim().slice(5));
  }

  const tEnd = now();
  const totalMs = Math.max(1, Math.round(tEnd - options.tRequestStart));
  const ttftMs =
    tFirstAnyToken !== null ? Math.max(1, Math.round(tFirstAnyToken - options.tRequestStart)) : totalMs;
  const ttfaMs =
    tFirstContentToken !== null
      ? Math.max(1, Math.round(tFirstContentToken - options.tRequestStart))
      : ttftMs;

  if (completionTokens === 0 && approxDeltaCount > 0) {
    completionTokens = approxDeltaCount;
  }

  const generationMs =
    tFirstAnyToken !== null && tLastToken !== null && tLastToken > tFirstAnyToken
      ? tLastToken - tFirstAnyToken
      : Math.max(50, totalMs - ttftMs);
  const tps =
    completionTokens > 0 ? Math.round((completionTokens / (generationMs / 1000)) * 10) / 10 : 0;

  return {
    content,
    reasoning,
    servedModel: servedModel || 'nexus/auto',
    promptTokens,
    completionTokens,
    reasoningTokens,
    cachedTokens,
    ttftMs,
    ttfaMs,
    totalMs,
    tps,
    circuitBroken,
    circuitBreakerReason,
    reportedCostUsd,
  };
}

/**
 * Executes a single Fireworks Nexus streaming chat completion through `/api/nexus/chat`
 * (or direct URL in Node capture scripts), with automatic 1x fallback retry if `reasoning_effort`
 * or `response_format` yields HTTP 400.
 */
export async function callNexusChatStream(params: NexusChatRequestParams): Promise<NexusChatResult> {
  const isDirectEndpoint = Boolean(params.endpointUrl && /^https?:\/\//i.test(params.endpointUrl));
  const url = params.endpointUrl || '/api/nexus/chat';

  const makeRequest = async (includeReasoningEffort: boolean, includeResponseFormat: boolean) => {
    const bodyObj: Record<string, unknown> = {
      model: 'auto',
      stream: true,
      stream_options: { include_usage: true },
      temperature: params.temperature ?? 0.1,
      max_tokens: params.maxTokens,
      prompt_cache_key: params.sessionAffinity,
      messages: [
        { role: 'system', content: params.systemPrompt },
        { role: 'user', content: params.userPrompt },
      ],
    };
    if (includeReasoningEffort && params.reasoningEffort) {
      bodyObj.reasoning_effort = params.reasoningEffort;
    }
    if (includeResponseFormat && params.responseFormatJson !== false) {
      bodyObj.response_format = { type: 'json_object' };
    }

    const headers: Record<string, string> = {
      'Content-Type': 'application/json',
      Accept: 'text/event-stream',
      'x-session-affinity': params.sessionAffinity,
    };

    if (isDirectEndpoint) {
      if (params.apiKey) headers['Authorization'] = `Bearer ${params.apiKey}`;
    } else {
      if (params.apiKey) headers['X-Nexus-Key'] = params.apiKey;
      headers['X-Fireworks-Region'] = params.region || 'global';
    }

    return fetch(url, {
      method: 'POST',
      headers,
      body: JSON.stringify(bodyObj),
      signal: params.signal,
    });
  };

  const tStart = performance.now();
  const baseTelemetry: TurnTelemetry = {
    turnId: params.turnId,
    wave: params.wave,
    label: params.label,
    probeCategory: params.probeCategory,
    servedModel: 'nexus/auto',
    isOpenWeight: true,
    ttftMs: 0,
    ttfaMs: 0,
    totalMs: 0,
    tps: 0,
    promptTokens: 0,
    completionTokens: 0,
    reasoningTokens: 0,
    cachedTokens: 0,
    cacheHitPct: 0,
    estimatedCostUsd: 0,
    estimatedRefCostUsd: 0,
    status: 'streaming',
  };
  params.onTelemetryUpdate?.(baseTelemetry);

  let resp = await makeRequest(true, true);

  // Automatic 400 compatibility retry stripping optional fields (v2.1 §5.2)
  if (resp.status === 400) {
    const errText = await resp.text().catch(() => '');
    const stripReasoning = /reasoning_effort/i.test(errText);
    const stripFormat = /response_format/i.test(errText);
    if (stripReasoning || stripFormat) {
      resp = await makeRequest(!stripReasoning, !stripFormat);
    } else {
      throw new Error(`Fireworks Nexus HTTP 400: ${errText.slice(0, 260)}`);
    }
  }

  if (!resp.ok) {
    const errText = await resp.text().catch(() => '');
    const retryAfter = resp.headers.get('retry-after');
    let hint = '';
    if (resp.status === 401) {
      hint = ' Check your Fireworks Nexus API key in Nexus Audit settings.';
    } else if (resp.status === 403 && /us|region|residency/i.test(errText)) {
      hint = ' Your account may require US Data Residency — toggle Region to US in settings and retry.';
    } else if (resp.status === 429) {
      hint = retryAfter ? ` Rate limited (retry-after: ${retryAfter}s).` : ' Rate limited by upstream.';
    }
    const errMsg = `HTTP ${resp.status}: ${errText.slice(0, 220)}${hint}`;
    const failedTelemetry: TurnTelemetry = {
      ...baseTelemetry,
      status: 'error',
      totalMs: Math.max(1, Math.round(performance.now() - tStart)),
      errorMessage: errMsg,
    };
    params.onTelemetryUpdate?.(failedTelemetry);
    throw new Error(errMsg);
  }

  if (!resp.body) {
    throw new Error('Fireworks Nexus response stream body was empty.');
  }

  const requestId = resp.headers.get('x-request-id') || undefined;
  const traceId = resp.headers.get('x-firerouter-trace-id') || undefined;
  const headerModel = resp.headers.get('x-firerouter-served-model');
  const headerCached = Number(resp.headers.get('fireworks-cached-prompt-tokens') || '0') || 0;
  const headerPrompt = Number(resp.headers.get('fireworks-prompt-tokens') || '0') || 0;

  const parsed = await parseFireworksSseStream(resp.body, {
    tRequestStart: tStart,
    headerServedModel: headerModel,
    headerCachedTokens: headerCached,
    headerPromptTokens: headerPrompt,
    onChunkTelemetry: (partial) => {
      params.onTelemetryUpdate?.({
        ...baseTelemetry,
        servedModel: partial.servedModel,
        requestId,
        traceId,
        ttftMs: partial.ttftMs,
        ttfaMs: partial.ttfaMs,
        tps: partial.tps,
        completionTokens: partial.approxTokens,
      });
    },
    onContentDelta: params.onContentDelta,
  });

  const cacheHitPct =
    parsed.promptTokens > 0
      ? Math.round((parsed.cachedTokens / parsed.promptTokens) * 1000) / 10
      : 0;

  const costEst = estimateTurnCostUsd({
    servedModel: parsed.servedModel,
    promptTokens: parsed.promptTokens,
    cachedTokens: parsed.cachedTokens,
    completionTokens: parsed.completionTokens,
    reportedCostUsd: parsed.reportedCostUsd,
  });

  const finalTelemetry: TurnTelemetry = {
    turnId: params.turnId,
    wave: params.wave,
    label: params.label,
    probeCategory: params.probeCategory,
    servedModel: parsed.servedModel,
    isOpenWeight: !parsed.circuitBroken,
    requestId,
    traceId,
    ttftMs: parsed.ttftMs,
    ttfaMs: parsed.ttfaMs,
    totalMs: parsed.totalMs,
    tps: parsed.tps,
    promptTokens: parsed.promptTokens,
    completionTokens: parsed.completionTokens,
    reasoningTokens: parsed.reasoningTokens,
    cachedTokens: parsed.cachedTokens,
    cacheHitPct,
    estimatedCostUsd: costEst.actualUsd,
    estimatedRefCostUsd: costEst.baselineUsd,
    status: parsed.circuitBroken ? 'circuit_broken' : 'done',
    errorMessage: parsed.circuitBreakerReason,
  };

  params.onTelemetryUpdate?.(finalTelemetry);

  return {
    content: parsed.content,
    reasoning: parsed.reasoning,
    telemetry: finalTelemetry,
    circuitBroken: parsed.circuitBroken,
    circuitBreakerReason: parsed.circuitBreakerReason,
  };
}
