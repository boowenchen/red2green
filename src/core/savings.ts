import type {
  ParsedSavingsLedger,
  ParsedSavingsRow,
  ProtobufMoney,
  TurnTelemetry,
  UsageSavingsResponse,
  UsageSavingsRow,
} from '../types/red2green';
import { normalizeModelId } from './openWeightGuard';

/**
 * Standard Protobuf Money conversion: units + nanos / 1e9 (v2.1 §2 & §5.2).
 */
export function protobufMoneyToUsd(money?: ProtobufMoney | null): number {
  if (!money) return 0;
  const units = Number(money.units ?? 0);
  const nanos = Number(money.nanos ?? 0);
  const safeUnits = Number.isFinite(units) ? units : 0;
  const safeNanos = Number.isFinite(nanos) ? nanos : 0;
  return safeUnits + safeNanos / 1e9;
}

function parseRow(row?: UsageSavingsRow | null, fallbackModel = 'TOTAL'): ParsedSavingsRow {
  const inputTokens = Number(row?.inputTokens ?? '0') || 0;
  const cacheReadInputTokens = Number(row?.cacheReadInputTokens ?? '0') || 0;
  const outputTokens = Number(row?.outputTokens ?? '0') || 0;
  const actualCostUsd = protobufMoneyToUsd(row?.actualCost);
  const baselineCostUsd = protobufMoneyToUsd(row?.baselineCost);
  const estimatedSavingsUsd = protobufMoneyToUsd(row?.estimatedSavings);

  const savingsPct =
    typeof row?.estimatedSavingsFraction === 'number' && Number.isFinite(row.estimatedSavingsFraction)
      ? Math.round(row.estimatedSavingsFraction * 1000) / 10
      : null;

  const cacheHitPct =
    typeof row?.cacheHitRateFraction === 'number' && Number.isFinite(row.cacheHitRateFraction)
      ? Math.round(row.cacheHitRateFraction * 1000) / 10
      : null;

  return {
    model: row?.model ? normalizeModelId(row.model) : fallbackModel,
    inputTokens,
    cacheReadInputTokens,
    outputTokens,
    actualCostUsd,
    baselineCostUsd,
    estimatedSavingsUsd,
    savingsPct,
    cacheHitPct,
  };
}

/**
 * Parses official Fireworks `POST /v1/accounts/{account_id}/usageSavings:query` response.
 * Note: Top-level fields are `total` and `usageSavings[]` (NOT nested under `data`).
 */
export function parseUsageSavingsResponse(
  json: UsageSavingsResponse,
  baselineLabel = 'Claude Opus 5.5'
): ParsedSavingsLedger {
  const total = parseRow(json.total, 'TOTAL');
  const rows = Array.isArray(json.usageSavings)
    ? json.usageSavings.map((r, i) => parseRow(r, `model-${i + 1}`))
    : [];

  return {
    source: 'official_api',
    baselineLabel,
    total,
    rows,
  };
}

// Public reference rates ($ per 1M tokens) for immediate single-run turn estimation
const OPEN_WEIGHT_RATES_PER_M: Record<string, { input: number; cachedInput: number; output: number }> = {
  'deepseek-v4p1-flash': { input: 0.3, cachedInput: 0.006, output: 0.9 },
  'glm-5p3': { input: 0.15, cachedInput: 0.03, output: 0.6 },
  'kimi-k3': { input: 0.5, cachedInput: 0.05, output: 2.0 },
  default: { input: 0.3, cachedInput: 0.015, output: 0.9 },
};

// Baseline frontier comparison rate (Claude Opus 5.5 reference: $15/1M input, $75/1M output)
const BASELINE_OPUS_PER_M = { input: 15.0, output: 75.0 };

export function estimateTurnCostUsd(params: {
  servedModel: string;
  promptTokens: number;
  cachedTokens: number;
  completionTokens: number;
  reportedCostUsd?: number;
}): { actualUsd: number; baselineUsd: number } {
  const modelKey = Object.keys(OPEN_WEIGHT_RATES_PER_M).find(
    (k) => k !== 'default' && params.servedModel.toLowerCase().includes(k)
  );
  const rates = OPEN_WEIGHT_RATES_PER_M[modelKey || 'default'];

  const uncachedInput = Math.max(0, params.promptTokens - params.cachedTokens);
  const computedActual =
    (uncachedInput * rates.input +
      params.cachedTokens * rates.cachedInput +
      params.completionTokens * rates.output) /
    1_000_000;

  const actualUsd =
    typeof params.reportedCostUsd === 'number' && Number.isFinite(params.reportedCostUsd)
      ? params.reportedCostUsd
      : computedActual;

  const baselineUsd =
    (params.promptTokens * BASELINE_OPUS_PER_M.input +
      params.completionTokens * BASELINE_OPUS_PER_M.output) /
    1_000_000;

  return { actualUsd, baselineUsd };
}

export function buildEstimatedLedgerFromTurns(
  turns: TurnTelemetry[],
  baselineLabel = 'Claude Opus 5.5 (Estimated from turn usage)'
): ParsedSavingsLedger {
  const byModel = new Map<string, ParsedSavingsRow>();

  for (const t of turns) {
    if (t.status !== 'done') continue;
    const key = t.servedModel || 'nexus/auto';
    const existing = byModel.get(key) ?? {
      model: key,
      inputTokens: 0,
      cacheReadInputTokens: 0,
      outputTokens: 0,
      actualCostUsd: 0,
      baselineCostUsd: 0,
      estimatedSavingsUsd: 0,
      savingsPct: null,
      cacheHitPct: null,
    };
    existing.inputTokens += t.promptTokens;
    existing.cacheReadInputTokens += t.cachedTokens;
    existing.outputTokens += t.completionTokens;
    existing.actualCostUsd += t.estimatedCostUsd;
    existing.baselineCostUsd += t.estimatedRefCostUsd;
    existing.estimatedSavingsUsd = Math.max(0, existing.baselineCostUsd - existing.actualCostUsd);
    existing.savingsPct =
      existing.baselineCostUsd > 0
        ? Math.round((existing.estimatedSavingsUsd / existing.baselineCostUsd) * 1000) / 10
        : null;
    existing.cacheHitPct =
      existing.inputTokens > 0
        ? Math.round((existing.cacheReadInputTokens / existing.inputTokens) * 1000) / 10
        : null;
    byModel.set(key, existing);
  }

  const rows = Array.from(byModel.values());
  const total: ParsedSavingsRow = rows.reduce(
    (acc, r) => ({
      model: 'TOTAL',
      inputTokens: acc.inputTokens + r.inputTokens,
      cacheReadInputTokens: acc.cacheReadInputTokens + r.cacheReadInputTokens,
      outputTokens: acc.outputTokens + r.outputTokens,
      actualCostUsd: acc.actualCostUsd + r.actualCostUsd,
      baselineCostUsd: acc.baselineCostUsd + r.baselineCostUsd,
      estimatedSavingsUsd: acc.estimatedSavingsUsd + r.estimatedSavingsUsd,
      savingsPct: null,
      cacheHitPct: null,
    }),
    {
      model: 'TOTAL',
      inputTokens: 0,
      cacheReadInputTokens: 0,
      outputTokens: 0,
      actualCostUsd: 0,
      baselineCostUsd: 0,
      estimatedSavingsUsd: 0,
      savingsPct: null,
      cacheHitPct: null,
    }
  );
  total.savingsPct =
    total.baselineCostUsd > 0
      ? Math.round((total.estimatedSavingsUsd / total.baselineCostUsd) * 1000) / 10
      : null;
  total.cacheHitPct =
    total.inputTokens > 0
      ? Math.round((total.cacheReadInputTokens / total.inputTokens) * 1000) / 10
      : null;

  return {
    source: 'estimated_turn_usage',
    baselineLabel,
    total,
    rows,
    note: 'Estimated from SSE turn usage & published open-weight rates vs Claude Opus 5.5 reference.',
  };
}

export async function lookupNexusAccountId(apiKey: string): Promise<{
  ok: boolean;
  accountId?: string;
  error?: string;
}> {
  const resp = await fetch('/api/nexus/accounts', {
    method: 'GET',
    headers: { 'X-Nexus-Key': apiKey },
  });
  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    return {
      ok: false,
      error: `Account lookup returned HTTP ${resp.status}. You may enter your Fireworks account ID manually. ${text.slice(0, 120)}`,
    };
  }
  const data = (await resp.json()) as { accounts?: Array<{ name?: string }> };
  const rawName = data.accounts?.[0]?.name || '';
  const accountId = rawName.replace(/^accounts\//, '').trim();
  if (!accountId) {
    return { ok: false, error: 'No account ID returned from /v1/accounts. Enter it manually.' };
  }
  return { ok: true, accountId };
}

export async function queryOfficialNexusSavings(params: {
  apiKey: string;
  accountId: string;
  days?: number;
  baseline?: 'claude-opus-5-5' | 'gpt-6-sol';
}): Promise<{ ok: boolean; ledger?: ParsedSavingsLedger; error?: string }> {
  const days = Math.min(Math.max(params.days ?? 7, 1), 90);
  const now = new Date();
  const endUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() + 1));
  const startUtc = new Date(Date.UTC(now.getUTCFullYear(), now.getUTCMonth(), now.getUTCDate() - days + 1));

  const baselineChoice =
    params.baseline === 'gpt-6-sol'
      ? { provider: 'PROVIDER_OPENAI', id: 'gpt-6-sol', label: 'GPT-6 Sol' }
      : { provider: 'PROVIDER_ANTHROPIC', id: 'claude-opus-5-5', label: 'Claude Opus 5.5' };

  const resp = await fetch('/api/nexus/savings', {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'X-Nexus-Key': params.apiKey,
    },
    body: JSON.stringify({
      accountId: params.accountId,
      startDate: {
        year: startUtc.getUTCFullYear(),
        month: startUtc.getUTCMonth() + 1,
        day: startUtc.getUTCDate(),
      },
      endDate: {
        year: endUtc.getUTCFullYear(),
        month: endUtc.getUTCMonth() + 1,
        day: endUtc.getUTCDate(),
      },
      baseline: {
        provider: baselineChoice.provider,
        id: baselineChoice.id,
      },
    }),
  });

  if (!resp.ok) {
    const text = await resp.text().catch(() => '');
    return {
      ok: false,
      error: `Savings API HTTP ${resp.status} — data may have batching delay or Savings API is not enabled on this key. Showing turn-usage estimate below. (${text.slice(0, 140)})`,
    };
  }

  const json = (await resp.json()) as UsageSavingsResponse;
  return {
    ok: true,
    ledger: parseUsageSavingsResponse(json, baselineChoice.label),
  };
}
