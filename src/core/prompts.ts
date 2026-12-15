import type { AdversarialTestCase, ProbeCategory, TestExecutionResult } from '../types/red2green';

/**
 * Fixed cacheable System Prefix shared across Wave 0, Wave 1, Stage 4 Patch, and Self-Heal.
 * Keeping this exact string byte-identical with identical `x-session-affinity` + `prompt_cache_key`
 * maximizes Per-Model KV Prefix Cache hits on Fireworks Nexus.
 */
export function buildSharedSystemPrefix(params: {
  sourceCode: string;
  targetName: string;
  availableSymbols: string[];
}): string {
  const symbolList = params.availableSymbols.length > 0 ? params.availableSymbols.join(', ') : params.targetName;
  return [
    'You are Red2Green, an adversarial JavaScript/TypeScript verification and minimal-patching engine.',
    'Keep internal reasoning brief and focused. Always reply with strict JSON matching the requested schema. Do NOT wrap JSON in markdown fences or prose.',
    '',
    'SANDBOX TEST CONTRACT:',
    '- Each test runs in an isolated async function: `async (target, exports, expect, assert) => { ... }` inside a fresh Web Worker with zero network access.',
    `- Primary target symbol: \`${params.targetName}\` (bound to \`target\` and \`exports.${params.targetName}\`).`,
    `- All exported/top-level callable symbols on \`exports\`: ${symbolList}.`,
    '- Every test MUST execute at least one `expect(...)` or `assert(...)` assertion (Zero-Assertion Gate rejects 0-assertion tests).',
    '- Supported matchers: `expect(val).toBe(exp)`, `.toEqual(exp)`, `.toBeCloseTo(exp, digits?)`, `.toBeTruthy()`, `.toBeFalsy()`, `.toBeGreaterThan(n)`, `.toBeLessThan(n)`, `.toBeGreaterThanOrEqual(n)`, `.toBeLessThanOrEqual(n)`, `.toContain(sub)`, `.toThrow(match?)`, `await expect(promise).rejects.toThrow(match?)`, and `expect(val).not.*`. Also `assert(cond, msg)`.',
    '- Always `await` async functions or promises. Never leave floating promises.',
    '- Tests must be 100% deterministic across timezones (use UTC / explicit arguments, never rely on local TZ or Date.now randomness).',
    '',
    'TARGET SOURCE CODE:',
    '```ts',
    params.sourceCode,
    '```',
  ].join('\n');
}

export function buildWave0PrimerPrompt(targetName: string): string {
  return [
    `STAGE: WAVE_0 (Cache Primer + BASELINE Lock + EDGE Probe) for \`${targetName}\`.`,
    'Generate:',
    '1. Exactly 2 `BASELINE` tests covering normal, valid happy-path behavior that MUST PASS on the ORIGINAL source code as written.',
    '2. Exactly 2 `EDGE` adversarial tests exposing real boundary/precision/invalid-input bugs that FAIL on the ORIGINAL source code and will PASS once properly fixed.',
    'Keep each test concise (3-12 lines of JS inside `testCode`, no TypeScript annotations inside `testCode`).',
    'Return strict JSON:',
    '{"tests":[{"id":"base_1","probe":"BASELINE","name":"...","rationale":"...","testCode":"..."},{"id":"edge_1","probe":"EDGE","name":"...","rationale":"...","testCode":"..."}]}',
  ].join('\n');
}

export function buildWave1ProbePrompt(
  probe: Extract<ProbeCategory, 'SECURITY' | 'CONCURRENCY' | 'INVARIANT'>,
  targetName: string
): string {
  const focusMap: Record<typeof probe, string> = {
    SECURITY:
      'Generate 1-2 SECURITY adversarial tests targeting real vulnerabilities in the source code (e.g. negative-value bypass, prototype pollution via __proto__/constructor, path traversal /../, case-sensitivity bypass, NaN/Infinity poisoning). Tests must FAIL on buggy code and PASS on fixed code.',
    CONCURRENCY:
      'Generate 1-2 CONCURRENCY / STATE-ISOLATION adversarial tests (e.g. Promise.all race conditions / double-spend, self-transfer aliasing, idempotency, or cross-call state corruption). If the target is synchronous, test repeated/re-entrant call isolation or mutation safety. Tests must FAIL on buggy code and PASS on fixed code.',
    INVARIANT:
      'Generate 1-2 INVARIANT adversarial tests checking mathematical/domain invariants (e.g. conservation of total balance, non-negative totals, exact cent arithmetic, UTC month-end clamping determinism, monotonicity). Tests must FAIL on buggy code and PASS on fixed code.',
  };

  return [
    `STAGE: WAVE_1 (${probe} Probe) for \`${targetName}\`.`,
    focusMap[probe],
    'Use plain JavaScript inside `testCode` (no TS type annotations). Every test must assert clearly with `expect(...)`.',
    'Return strict JSON:',
    `{"tests":[{"id":"${probe.toLowerCase()}_1","probe":"${probe}","name":"...","rationale":"...","testCode":"..."}]}`,
  ].join('\n');
}

export function buildStage4PatchPrompt(params: {
  targetName: string;
  baselineTests: AdversarialTestCase[];
  failingResults: TestExecutionResult[];
  allTests: AdversarialTestCase[];
}): string {
  const failingSummary = params.failingResults
    .map((r) => {
      const tc = params.allTests.find((t) => t.id === r.id);
      return [
        `- [${r.probe}] ${r.name} (id=${r.id}): ${r.status}`,
        `  Error: ${r.errorMessage || 'Assertion failed'}`,
        tc ? `  TestCode: ${tc.testCode}` : '',
      ]
        .filter(Boolean)
        .join('\n');
    })
    .join('\n');

  const baselineSummary = params.baselineTests
    .map((t) => `- [BASELINE LOCK] ${t.name}: ${t.testCode}`)
    .join('\n');

  return [
    `STAGE: STAGE_4 (Root-Cause Diagnosis & Minimal Structured Patch) for \`${params.targetName}\`.`,
    'The following adversarial tests FAILED (RED) in the live browser sandbox:',
    failingSummary,
    '',
    'The following BASELINE tests ALREADY PASSED on original code and MUST REMAIN GREEN (Regression Lock):',
    baselineSummary || '(none)',
    '',
    'PATCH RULES:',
    '- Preserve all exported symbol names and TypeScript signatures.',
    '- NEVER use placeholder comments like `// ... existing code` or `...`.',
    '- Provide `"strategy": "hunks"` with exact unique `{ "search", "replace" }` hunks, AND/OR `"strategy": "full_rewrite"` with complete valid TypeScript in `"patchedCode"` (preferred if multiple interleaved lines change).',
    '- Fix the true root causes cleanly — never hardcode test values.',
    'Return strict JSON:',
    '{"rootCause":"...","strategy":"full_rewrite","patchedCode":"<COMPLETE VALID TYPESCRIPT SOURCE>","fixedBehaviors":["..."]}',
  ].join('\n');
}

export function buildSelfHealPrompt(params: {
  targetName: string;
  previousPatchError: string;
  remainingFailures: TestExecutionResult[];
  allTests: AdversarialTestCase[];
}): string {
  const failText = params.remainingFailures
    .map((r) => {
      const tc = params.allTests.find((t) => t.id === r.id);
      return `- [${r.probe}] ${r.name}: ${r.errorMessage || r.status}${tc ? ` | Code: ${tc.testCode}` : ''}`;
    })
    .join('\n');

  return [
    `STAGE: SELF_HEAL_RETRY for \`${params.targetName}\`.`,
    `Previous patch attempt failed verification: ${params.previousPatchError}`,
    failText ? `Remaining failing tests:\n${failText}` : '',
    'Return a complete, syntactically valid TypeScript `"full_rewrite"` in `"patchedCode"` that keeps all BASELINE tests GREEN and turns every failing adversarial test GREEN without placeholder comments.',
    'Return strict JSON:',
    '{"rootCause":"...","strategy":"full_rewrite","patchedCode":"<COMPLETE VALID TYPESCRIPT SOURCE>","fixedBehaviors":["..."]}',
  ]
    .filter(Boolean)
    .join('\n');
}
