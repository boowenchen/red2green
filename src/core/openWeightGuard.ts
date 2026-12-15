/**
 * Open-Weight Compliance Circuit Breaker (v2.1 spec §2 & §5.2).
 * Blocks closed-weight provider routes (Claude, OpenAI GPT/o1/o3/o4, ChatGPT, Bedrock)
 * while allowing open-weight models including `gpt-oss-*`, `deepseek-*`, `glm-*`, `kimi-*`, `qwen-*`, `llama-*`.
 */
export const CLOSED_MODEL_REGEX = /(^|\/)(claude-|gpt-(?!oss)|o[134](?:-|$)|chatgpt-|bedrock\/)/i;

export function normalizeModelId(rawModel: string | null | undefined): string {
  if (!rawModel) return '';
  return rawModel.trim().replace(/^accounts\/fireworks\/models\//i, '');
}

export function isClosedWeightModel(rawModel: string | null | undefined): boolean {
  const normalized = normalizeModelId(rawModel);
  if (!normalized || normalized.toLowerCase() === 'auto') {
    return false;
  }
  return CLOSED_MODEL_REGEX.test(normalized);
}

export function assertOpenWeightModel(rawModel: string | null | undefined): {
  ok: boolean;
  normalizedModel: string;
  reason?: string;
} {
  const normalizedModel = normalizeModelId(rawModel);
  if (isClosedWeightModel(normalizedModel)) {
    return {
      ok: false,
      normalizedModel,
      reason: `NON-OPEN-WEIGHT ROUTE DETECTED ("${normalizedModel}"). Your Fireworks account may have a closed-weight Provider Key linked in settings/provider-keys. Run aborted and excluded from Verified Open-Weight Traces.`,
    };
  }
  return { ok: true, normalizedModel };
}

export function formatDisplayModel(rawModel: string | null | undefined): string {
  const normalized = normalizeModelId(rawModel);
  if (!normalized) return 'nexus/auto';
  return normalized;
}
