export type RunMode = 'VERIFIED_TRACE' | 'LOCAL_SANDBOX' | 'LIVE_NEXUS';

export type FireworksRegion = 'global' | 'us';

export type ProbeCategory =
  | 'BASELINE'
  | 'EDGE'
  | 'SECURITY'
  | 'CONCURRENCY'
  | 'INVARIANT';

export interface AdversarialTestCase {
  id: string;
  probe: ProbeCategory;
  name: string;
  testCode: string;
  rationale: string;
}

export type TestExecutionStatus = 'PASS' | 'FAIL' | 'TIMEOUT' | 'INVALID_TEST';

export interface TestExecutionResult {
  id: string;
  probe: ProbeCategory;
  name: string;
  rationale: string;
  status: TestExecutionStatus;
  durationMs: number;
  assertionCount: number;
  errorMessage?: string;
  expected?: string;
  actual?: string;
  stack?: string;
  sourceLine?: number;
  phase: 'RED' | 'GREEN';
}

export interface StructuredPatchHunk {
  search: string;
  replace: string;
}

export interface StructuredPatch {
  rootCause: string;
  strategy: 'hunks' | 'full_rewrite';
  hunks?: StructuredPatchHunk[];
  patchedCode?: string;
  fixedBehaviors: string[];
}

export type WaveStage = 'WAVE_0' | 'WAVE_1' | 'STAGE_4' | 'SELF_HEAL';

export interface TurnTelemetry {
  turnId: string;
  wave: WaveStage;
  label: string;
  probeCategory?: ProbeCategory;
  servedModel: string;
  isOpenWeight: boolean;
  requestId?: string;
  traceId?: string;
  ttftMs: number;
  ttfaMs: number;
  totalMs: number;
  tps: number;
  promptTokens: number;
  completionTokens: number;
  reasoningTokens: number;
  cachedTokens: number;
  cacheHitPct: number;
  estimatedCostUsd: number;
  estimatedRefCostUsd: number;
  status: 'idle' | 'streaming' | 'done' | 'error' | 'circuit_broken';
  errorMessage?: string;
}

export interface LiveBugMutation {
  label: string;
  description: string;
  search: string;
  replace: string;
}

export interface BuiltInCase {
  id: string;
  title: string;
  shortTitle: string;
  domain: string;
  filename: string;
  targetName: string;
  summary: string;
  bugHint: string;
  sourceCode: string;
  liveBugMutation: LiveBugMutation;
}

export interface VerifiedTrace {
  caseId: string;
  sourceHash: string;
  targetName: string;
  capturedAtUtc: string;
  requestIds: string[];
  traceIds: string[];
  servedModels: string[];
  turns: TurnTelemetry[];
  tests: AdversarialTestCase[];
  patch: StructuredPatch;
  totalWallMs: number;
  notes: string;
}

export interface PreflightResult {
  ok: boolean;
  transpiledCode: string;
  symbols: string[];
  defaultTarget: string | null;
  error?: string;
  warnings: string[];
}

export interface PatchApplicationResult {
  ok: boolean;
  patchedCode?: string;
  unifiedDiff?: string;
  matchTiers?: Array<'exact' | 'trim_end' | 'indent_shift' | 'full_rewrite'>;
  error?: string;
}

export type PipelineStage =
  | 'IDLE'
  | 'PREFLIGHT'
  | 'WAVE_0'
  | 'WAVE_1'
  | 'SANDBOX_RED'
  | 'PATCHING'
  | 'SANDBOX_GREEN'
  | 'SELF_HEAL'
  | 'DONE_GREEN'
  | 'DONE_PARTIAL'
  | 'DONE_LOCAL'
  | 'CIRCUIT_BROKEN'
  | 'ERROR';

export interface RunSummary {
  mode: RunMode;
  stage: PipelineStage;
  sourceHash: string;
  targetName: string;
  capturedAtUtc?: string;
  requestIds: string[];
  turns: TurnTelemetry[];
  tests: AdversarialTestCase[];
  baselineLockedIds: string[];
  redResults: TestExecutionResult[];
  greenResults: TestExecutionResult[];
  patch?: StructuredPatch;
  patchedCode?: string;
  unifiedDiff?: string;
  selfHealUsed: boolean;
  wallTimeMs: number;
  circuitBreakerReason?: string;
  errorMessage?: string;
  notice?: string;
  sandboxMode?: 'null-origin' | 'cross-site' | 'node';
}

export interface ProtobufMoney {
  currencyCode?: string;
  units?: string | number;
  nanos?: number;
}

export interface UsageSavingsRow {
  model?: string;
  inputTokens?: string;
  cacheReadInputTokens?: string;
  outputTokens?: string;
  actualCost?: ProtobufMoney;
  baselineCost?: ProtobufMoney;
  estimatedSavings?: ProtobufMoney;
  estimatedSavingsFraction?: number;
  cacheHitRateFraction?: number;
}

export interface UsageSavingsResponse {
  total?: UsageSavingsRow;
  usageSavings?: UsageSavingsRow[];
}

export interface ParsedSavingsRow {
  model: string;
  inputTokens: number;
  cacheReadInputTokens: number;
  outputTokens: number;
  actualCostUsd: number;
  baselineCostUsd: number;
  estimatedSavingsUsd: number;
  savingsPct: number | null;
  cacheHitPct: number | null;
}

export interface ParsedSavingsLedger {
  source: 'official_api' | 'estimated_turn_usage' | 'build_snapshot';
  baselineLabel: string;
  total: ParsedSavingsRow;
  rows: ParsedSavingsRow[];
  note?: string;
}

export interface BuildProofSnapshot {
  generatedAtUtc: string;
  track: string;
  codingAgent: string;
  modelPolicy: string;
  closedModelTurns: number;
  openWeightTurns: number;
  servedModels: string[];
  totalPromptTokens: number;
  totalCachedTokens: number;
  totalCompletionTokens: number;
  totalEstimatedCostUsd: number;
  totalEstimatedBaselineUsd: number;
  totalEstimatedSavingsUsd: number;
  savingsBaselineLabel: string;
  verifiedCaseCaptures: Array<{
    caseId: string;
    capturedAtUtc: string;
    servedModels: string[];
    requestIds: string[];
    wallTimeMs: number;
    redCount: number;
    greenPassCount: number;
    totalTests: number;
  }>;
  disclosure: string;
}
