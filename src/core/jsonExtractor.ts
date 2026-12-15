import type { AdversarialTestCase, ProbeCategory, StructuredPatch } from '../types/red2green';

const VALID_PROBES = new Set<ProbeCategory>([
  'BASELINE',
  'EDGE',
  'SECURITY',
  'CONCURRENCY',
  'INVARIANT',
]);

/**
 * Strips `<think>...</think>` blocks and markdown code fences before balanced-brace JSON extraction.
 */
export function stripThinkAndFences(raw: string): string {
  let cleaned = raw.replace(/<think>[\s\S]*?<\/think>/gi, '').trim();
  // If an unclosed <think> tag exists before JSON, strip up to first `{`
  if (/^<think>/i.test(cleaned)) {
    const firstBrace = cleaned.indexOf('{');
    if (firstBrace >= 0) {
      cleaned = cleaned.slice(firstBrace);
    }
  }
  const fenced = cleaned.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) {
    cleaned = fenced[1].trim();
  }
  return cleaned;
}

/**
 * Extracts the outermost balanced JSON object string from arbitrary model output.
 */
export function extractBalancedJsonObject(raw: string): string | null {
  const cleaned = stripThinkAndFences(raw);
  const start = cleaned.indexOf('{');
  if (start === -1) return null;

  let depth = 0;
  let inString = false;
  let escaped = false;

  for (let i = start; i < cleaned.length; i++) {
    const ch = cleaned[i];
    if (inString) {
      if (escaped) {
        escaped = false;
      } else if (ch === '\\') {
        escaped = true;
      } else if (ch === '"') {
        inString = false;
      }
      continue;
    }

    if (ch === '"') {
      inString = true;
    } else if (ch === '{') {
      depth++;
    } else if (ch === '}') {
      depth--;
      if (depth === 0) {
        return cleaned.slice(start, i + 1);
      }
    }
  }
  return null;
}

export function parseJsonObjectSafe<T = Record<string, unknown>>(raw: string): T | null {
  const cleaned = stripThinkAndFences(raw);
  try {
    const parsed = JSON.parse(cleaned);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as T;
    }
  } catch {
    // Fall through to balanced extraction
  }
  const balanced = extractBalancedJsonObject(cleaned);
  if (!balanced) return null;
  try {
    const parsed = JSON.parse(balanced);
    if (parsed && typeof parsed === 'object' && !Array.isArray(parsed)) {
      return parsed as T;
    }
  } catch {
    return null;
  }
  return null;
}

function normalizeTestCase(
  item: unknown,
  fallbackProbe: ProbeCategory,
  index: number,
  idPrefix: string
): AdversarialTestCase | null {
  if (!item || typeof item !== 'object') return null;
  const obj = item as Record<string, unknown>;
  const rawName = typeof obj.name === 'string' ? obj.name.trim() : '';
  const rawCode = typeof obj.testCode === 'string' ? obj.testCode.trim() : '';
  if (!rawName || !rawCode) return null;

  const rawProbe = typeof obj.probe === 'string' ? obj.probe.toUpperCase().trim() : '';
  const probe: ProbeCategory = VALID_PROBES.has(rawProbe as ProbeCategory)
    ? (rawProbe as ProbeCategory)
    : fallbackProbe;

  const rawId =
    typeof obj.id === 'string' && obj.id.trim().length > 0
      ? obj.id.trim().replace(/[^a-zA-Z0-9_-]/g, '_')
      : `${idPrefix}_${index + 1}`;
  const rationale =
    typeof obj.rationale === 'string' && obj.rationale.trim().length > 0
      ? obj.rationale.trim()
      : `${probe} verification probe`;

  return {
    id: rawId,
    probe,
    name: rawName,
    testCode: rawCode,
    rationale,
  };
}

/**
 * Extracts `tests: AdversarialTestCase[]` with partial object salvage if a trailing object is truncated.
 */
export function extractAdversarialTests(
  raw: string,
  fallbackProbe: ProbeCategory,
  idPrefix: string
): AdversarialTestCase[] {
  const parsed = parseJsonObjectSafe<{ tests?: unknown[] }>(raw);
  if (parsed && Array.isArray(parsed.tests)) {
    const out: AdversarialTestCase[] = [];
    for (let i = 0; i < parsed.tests.length; i++) {
      const tc = normalizeTestCase(parsed.tests[i], fallbackProbe, i, idPrefix);
      if (tc) out.push(tc);
    }
    if (out.length > 0) return out;
  }

  // Salvage individual JSON objects inside "tests": [ { ... }, { ... }
  const cleaned = stripThinkAndFences(raw);
  const testsIdx = cleaned.indexOf('"tests"');
  if (testsIdx === -1) return [];
  const arrStart = cleaned.indexOf('[', testsIdx);
  if (arrStart === -1) return [];

  const salvaged: AdversarialTestCase[] = [];
  let i = arrStart + 1;
  while (i < cleaned.length) {
    const objStart = cleaned.indexOf('{', i);
    if (objStart === -1) break;
    let depth = 0;
    let inString = false;
    let escaped = false;
    let objEnd = -1;
    for (let j = objStart; j < cleaned.length; j++) {
      const ch = cleaned[j];
      if (inString) {
        if (escaped) escaped = false;
        else if (ch === '\\') escaped = true;
        else if (ch === '"') inString = false;
        continue;
      }
      if (ch === '"') inString = true;
      else if (ch === '{') depth++;
      else if (ch === '}') {
        depth--;
        if (depth === 0) {
          objEnd = j;
          break;
        }
      }
    }
    if (objEnd === -1) break;
    const candidate = cleaned.slice(objStart, objEnd + 1);
    try {
      const obj = JSON.parse(candidate);
      const tc = normalizeTestCase(obj, fallbackProbe, salvaged.length, idPrefix);
      if (tc) salvaged.push(tc);
    } catch {
      // Skip malformed entry, continue salvaging remaining valid entries
    }
    i = objEnd + 1;
  }
  return salvaged;
}

export function extractStructuredPatch(raw: string): StructuredPatch | null {
  const parsed = parseJsonObjectSafe<Record<string, unknown>>(raw);
  if (!parsed) return null;

  const rootCause =
    typeof parsed.rootCause === 'string' && parsed.rootCause.trim()
      ? parsed.rootCause.trim()
      : 'Detected behavioral/security defect from failing adversarial probes.';

  const strategyRaw = typeof parsed.strategy === 'string' ? parsed.strategy.trim() : '';
  const patchedCode =
    typeof parsed.patchedCode === 'string' && parsed.patchedCode.trim()
      ? parsed.patchedCode
      : undefined;

  const rawHunks = Array.isArray(parsed.hunks) ? parsed.hunks : [];
  const hunks = rawHunks
    .filter(
      (h): h is { search: string; replace: string } =>
        Boolean(h) &&
        typeof h === 'object' &&
        typeof (h as Record<string, unknown>).search === 'string' &&
        typeof (h as Record<string, unknown>).replace === 'string'
    )
    .map((h) => ({ search: h.search, replace: h.replace }));

  const fixedBehaviors = Array.isArray(parsed.fixedBehaviors)
    ? parsed.fixedBehaviors.filter((x): x is string => typeof x === 'string' && x.trim().length > 0)
    : [];

  if (strategyRaw === 'hunks' && hunks.length > 0) {
    return {
      rootCause,
      strategy: 'hunks',
      hunks,
      patchedCode,
      fixedBehaviors,
    };
  }

  if (patchedCode) {
    return {
      rootCause,
      strategy: 'full_rewrite',
      hunks: hunks.length > 0 ? hunks : undefined,
      patchedCode,
      fixedBehaviors,
    };
  }

  if (hunks.length > 0) {
    return {
      rootCause,
      strategy: 'hunks',
      hunks,
      fixedBehaviors,
    };
  }

  return null;
}
