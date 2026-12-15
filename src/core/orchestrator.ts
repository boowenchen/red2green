import type {
  AdversarialTestCase,
  FireworksRegion,
  PipelineStage,
  RunMode,
  RunSummary,
  StructuredPatch,
  TestExecutionResult,
  TurnTelemetry,
  VerifiedTrace,
} from '../types/red2green';
import { sha256Hex } from './hash';
import { extractAdversarialTests, extractStructuredPatch } from './jsonExtractor';
import { applyStructuredPatch } from './patchEngine';
import {
  buildSelfHealPrompt,
  buildSharedSystemPrefix,
  buildStage4PatchPrompt,
  buildWave0PrimerPrompt,
  buildWave1ProbePrompt,
} from './prompts';
import type { SandboxExecutor } from './sandboxRunner';
import { callNexusChatStream } from './sseParser';
import { preflightSource } from './transpiler';

export interface RunRed2GreenOptions {
  sourceCode: string;
  filename: string;
  preferredTarget?: string | null;
  apiKey?: string | null;
  region?: FireworksRegion;
  directEndpointUrl?: string;
  matchedTrace?: VerifiedTrace | null;
  activeTestsForLocalMode?: AdversarialTestCase[];
  sandboxExecutor: SandboxExecutor;
  signal?: AbortSignal;
  onProgress?: (summary: RunSummary) => void;
}

function dedupeTests(tests: AdversarialTestCase[]): AdversarialTestCase[] {
  const seenIds = new Set<string>();
  const out: AdversarialTestCase[] = [];
  for (const tc of tests) {
    let id = tc.id;
    let suffix = 2;
    while (seenIds.has(id)) {
      id = `${tc.id}_${suffix++}`;
    }
    seenIds.add(id);
    out.push({ ...tc, id });
  }
  return out;
}

function evaluateGreenGate(
  baselineLockedIds: string[],
  redResults: TestExecutionResult[],
  greenResults: TestExecutionResult[]
): {
  allGreen: boolean;
  baselineIntact: boolean;
  remainingFailures: TestExecutionResult[];
} {
  const baselineSet = new Set(baselineLockedIds);
  const redFailedSet = new Set(
    redResults.filter((r) => r.probe !== 'BASELINE' && r.status !== 'PASS').map((r) => r.id)
  );

  const baselineFailures = greenResults.filter(
    (r) => baselineSet.has(r.id) && r.status !== 'PASS'
  );
  const remainingFailures = greenResults.filter(
    (r) =>
      (baselineSet.has(r.id) || redFailedSet.has(r.id) || r.probe !== 'BASELINE') &&
      r.status !== 'PASS' &&
      r.status !== 'INVALID_TEST'
  );

  const baselineIntact = baselineFailures.length === 0;
  const allGreen = baselineIntact && remainingFailures.length === 0 && greenResults.some((r) => r.status === 'PASS');

  return { allGreen, baselineIntact, remainingFailures };
}

/**
 * Generates an exportable standalone Vitest `.test.ts` file from the run's tests & target.
 */
export function buildExportableVitestFile(params: {
  filename: string;
  targetName: string;
  tests: AdversarialTestCase[];
}): string {
  const importPath = `./${params.filename.replace(/\.(ts|tsx|js|jsx|mjs|cjs)$/i, '')}`;
  const blocks = params.tests
    .map((tc) => {
      const indented = tc.testCode
        .trim()
        .split('\n')
        .map((line) => `    ${line}`)
        .join('\n');
      return `  it(${JSON.stringify(`[${tc.probe}] ${tc.name}`)}, async () => {\n${indented}\n  });`;
    })
    .join('\n\n');

  return [
    `import { describe, it, expect, assert } from 'vitest';`,
    `import * as exports from ${JSON.stringify(importPath)};`,
    ``,
    `const target = (exports as Record<string, unknown>)[${JSON.stringify(params.targetName)}] ?? (exports as Record<string, unknown>).default ?? exports;`,
    ``,
    `describe(${JSON.stringify(`Red2Green Verification · ${params.targetName}`)}, () => {`,
    blocks,
    `});`,
    ``,
  ].join('\n');
}

/**
 * Main 5-Stage Red2Green Orchestrator (v2.1):
 * - Mode 1 (`LIVE_NEXUS`): Real Fireworks Nexus `model: "auto"` Wave 0 -> Wave 1 -> Stage 3 RED -> Stage 4 Patch -> Stage 5 GREEN (+ 1x Self-Heal)
 * - Mode 2 (`VERIFIED_TRACE`): Exact `sourceHash` match with no BYOK key -> replays real captured Nexus telemetry while running Stage 3 & Stage 5 LIVE in browser sandbox
 * - Mode 3 (`LOCAL_SANDBOX`): Edited code / `Inject Live Bug` with no BYOK key -> runs tests LIVE against edited source in browser sandbox (never fakes or replays stale results)
 */
export async function runRed2GreenPipeline(options: RunRed2GreenOptions): Promise<RunSummary> {
  const wallStart = performance.now();
  const sourceHash = await sha256Hex(options.sourceCode);
  const hasKey = Boolean(options.apiKey && options.apiKey.trim().length > 0);
  const traceMatches = Boolean(options.matchedTrace && options.matchedTrace.sourceHash === sourceHash);

  const mode: RunMode = hasKey
    ? 'LIVE_NEXUS'
    : traceMatches
      ? 'VERIFIED_TRACE'
      : 'LOCAL_SANDBOX';

  const summary: RunSummary = {
    mode,
    stage: 'PREFLIGHT',
    sourceHash,
    targetName: options.preferredTarget || '',
    capturedAtUtc: mode === 'VERIFIED_TRACE' ? options.matchedTrace?.capturedAtUtc : undefined,
    requestIds: [],
    turns: [],
    tests: [],
    baselineLockedIds: [],
    redResults: [],
    greenResults: [],
    selfHealUsed: false,
    wallTimeMs: 0,
  };

  const emit = (stage?: PipelineStage) => {
    if (stage) summary.stage = stage;
    summary.wallTimeMs = Math.max(1, Math.round(performance.now() - wallStart));
    options.onProgress?.({
      ...summary,
      turns: [...summary.turns],
      tests: [...summary.tests],
      baselineLockedIds: [...summary.baselineLockedIds],
      redResults: [...summary.redResults],
      greenResults: [...summary.greenResults],
      requestIds: [...summary.requestIds],
    });
  };

  emit('PREFLIGHT');

  // ── Pre-flight: sucrase(["typescript","imports"]) + acorn AST ──
  const preflight = preflightSource(options.sourceCode, options.preferredTarget);
  if (!preflight.ok) {
    summary.errorMessage = preflight.error || 'Pre-flight compilation failed.';
    emit('ERROR');
    return summary;
  }

  const targetName = preflight.defaultTarget || options.preferredTarget || 'default';
  summary.targetName = targetName;

  // ── MODE A: LOCAL SANDBOX MODE (User edited code without BYOK key) ──
  if (mode === 'LOCAL_SANDBOX') {
    const testsToRun =
      options.activeTestsForLocalMode && options.activeTestsForLocalMode.length > 0
        ? options.activeTestsForLocalMode
        : [
            {
              id: 'local_smoke_1',
              probe: 'BASELINE' as const,
              name: `Target symbol "${targetName}" is callable`,
              rationale: 'Local sandbox smoke check on custom pasted source (no API key supplied).',
              testCode: `expect(typeof target === 'function' || typeof target === 'object').toBe(true);`,
            },
          ];

    summary.tests = testsToRun;
    summary.notice =
      'LOCAL SANDBOX MODE — Source code changed from verified trace hash. Executing real sandbox assertions directly against your modified code. Add a Fireworks Nexus BYOK key in Nexus Audit to generate fresh AI probes & auto-patches.';
    emit('SANDBOX_RED');

    const localRun = await options.sandboxExecutor({
      sourceCode: options.sourceCode,
      transpiledCode: preflight.transpiledCode,
      targetName,
      tests: testsToRun,
      phase: 'RED',
      signal: options.signal,
    });
    summary.redResults = localRun.results;
    summary.sandboxMode = localRun.sandboxMode;
    summary.baselineLockedIds = localRun.results
      .filter((r) => r.probe === 'BASELINE' && r.status === 'PASS')
      .map((r) => r.id);

    const allPassed =
      localRun.results.length > 0 && localRun.results.every((r) => r.status === 'PASS');
    if (allPassed) {
      summary.greenResults = localRun.results.map((r) => ({ ...r, phase: 'GREEN' }));
      summary.notice =
        'LOCAL SANDBOX MODE — All sandbox tests passed directly on your edited source code (zero API calls).';
    }
    emit('DONE_LOCAL');
    return summary;
  }

  // ── MODE B: VERIFIED TRACE MODE (Exact hash match, zero API calls, REAL live sandbox) ──
  if (mode === 'VERIFIED_TRACE' && options.matchedTrace) {
    const trace = options.matchedTrace;
    summary.turns = trace.turns.map((t) => ({ ...t }));
    summary.requestIds = [...trace.requestIds];
    summary.tests = [...trace.tests];
    summary.capturedAtUtc = trace.capturedAtUtc;
    emit('SANDBOX_RED');

    // Stage 3: Execute ALL tests LIVE in real 3-layer sandbox against buggy original code
    const redExec = await options.sandboxExecutor({
      sourceCode: options.sourceCode,
      transpiledCode: preflight.transpiledCode,
      targetName,
      tests: trace.tests,
      phase: 'RED',
      signal: options.signal,
    });
    summary.redResults = redExec.results;
    summary.sandboxMode = redExec.sandboxMode;
    summary.baselineLockedIds = redExec.results
      .filter((r) => r.probe === 'BASELINE' && r.status === 'PASS')
      .map((r) => r.id);

    emit('PATCHING');
    const patchApp = applyStructuredPatch(
      options.sourceCode,
      trace.patch,
      targetName,
      options.filename
    );
    if (!patchApp.ok || !patchApp.patchedCode) {
      summary.errorMessage = patchApp.error || 'Captured trace patch failed to apply.';
      emit('ERROR');
      return summary;
    }

    summary.patch = trace.patch;
    summary.patchedCode = patchApp.patchedCode;
    summary.unifiedDiff = patchApp.unifiedDiff;

    emit('SANDBOX_GREEN');
    const patchedPreflight = preflightSource(patchApp.patchedCode, targetName);
    if (!patchedPreflight.ok) {
      summary.errorMessage = patchedPreflight.error;
      emit('ERROR');
      return summary;
    }

    // Stage 5: Execute ALL tests LIVE in real 3-layer sandbox against patched code
    const greenExec = await options.sandboxExecutor({
      sourceCode: patchApp.patchedCode,
      transpiledCode: patchedPreflight.transpiledCode,
      targetName,
      tests: trace.tests,
      phase: 'GREEN',
      signal: options.signal,
    });
    summary.greenResults = greenExec.results;

    const gate = evaluateGreenGate(summary.baselineLockedIds, summary.redResults, summary.greenResults);
    emit(gate.allGreen ? 'DONE_GREEN' : 'DONE_PARTIAL');
    return summary;
  }

  // ── MODE C: LIVE FIREWORKS NEXUS (BYOK) ──
  const apiKey = options.apiKey!.trim();
  const sharedSystem = buildSharedSystemPrefix({
    sourceCode: options.sourceCode,
    targetName,
    availableSymbols: preflight.symbols,
  });

  const upsertTurn = (turn: TurnTelemetry) => {
    const idx = summary.turns.findIndex((t) => t.turnId === turn.turnId);
    if (idx === -1) summary.turns.push(turn);
    else summary.turns[idx] = turn;
    if (turn.requestId && !summary.requestIds.includes(turn.requestId)) {
      summary.requestIds.push(turn.requestId);
    }
    emit();
  };

  // Stage 1: Wave 0 Cache Primer (MUST finish before Wave 1 so KV prefix cache warms up!)
  emit('WAVE_0');
  const wave0Result = await callNexusChatStream({
    apiKey,
    region: options.region,
    endpointUrl: options.directEndpointUrl,
    sessionAffinity: sourceHash,
    systemPrompt: sharedSystem,
    userPrompt: buildWave0PrimerPrompt(targetName),
    maxTokens: 2200,
    reasoningEffort: 'low',
    turnId: 'wave0_primer',
    wave: 'WAVE_0',
    label: 'Wave 0 · Primer + BASELINE + EDGE',
    probeCategory: 'EDGE',
    signal: options.signal,
    onTelemetryUpdate: upsertTurn,
  });

  if (wave0Result.circuitBroken) {
    summary.circuitBreakerReason = wave0Result.circuitBreakerReason;
    emit('CIRCUIT_BROKEN');
    return summary;
  }

  const wave0Tests = extractAdversarialTests(wave0Result.content, 'EDGE', 'w0');

  // Stage 2: Wave 1 Three-Way Parallel Fan-Out (Warm KV Cache with identical prefix + affinity!)
  emit('WAVE_1');
  const wave1Probes: Array<'SECURITY' | 'CONCURRENCY' | 'INVARIANT'> = [
    'SECURITY',
    'CONCURRENCY',
    'INVARIANT',
  ];

  const wave1Settled = await Promise.all(
    wave1Probes.map((probe) =>
      callNexusChatStream({
        apiKey,
        region: options.region,
        endpointUrl: options.directEndpointUrl,
        sessionAffinity: sourceHash,
        systemPrompt: sharedSystem,
        userPrompt: buildWave1ProbePrompt(probe, targetName),
        maxTokens: 2200,
        reasoningEffort: 'low',
        turnId: `wave1_${probe.toLowerCase()}`,
        wave: 'WAVE_1',
        label: `Wave 1 · ${probe}`,
        probeCategory: probe,
        signal: options.signal,
        onTelemetryUpdate: upsertTurn,
      })
    )
  );

  for (const res of wave1Settled) {
    if (res.circuitBroken) {
      summary.circuitBreakerReason = res.circuitBreakerReason;
      emit('CIRCUIT_BROKEN');
      return summary;
    }
  }

  const wave1Tests = wave1Settled.flatMap((res, idx) =>
    extractAdversarialTests(res.content, wave1Probes[idx], `w1_${wave1Probes[idx].toLowerCase()}`)
  );

  const allTests = dedupeTests([...wave0Tests, ...wave1Tests]);
  summary.tests = allTests;

  if (allTests.length === 0) {
    summary.errorMessage = 'Nexus probes returned 0 parseable tests. Please retry.';
    emit('ERROR');
    return summary;
  }

  // Stage 3: Real Sandbox RED Phase + Happy-Path BASELINE Lock
  emit('SANDBOX_RED');
  const redExec = await options.sandboxExecutor({
    sourceCode: options.sourceCode,
    transpiledCode: preflight.transpiledCode,
    targetName,
    tests: allTests,
    phase: 'RED',
    signal: options.signal,
  });

  summary.redResults = redExec.results;
  summary.sandboxMode = redExec.sandboxMode;

  // Lock ONLY BASELINE tests that genuinely passed on original code
  const baselineLockedIds = redExec.results
    .filter((r) => r.probe === 'BASELINE' && r.status === 'PASS')
    .map((r) => r.id);
  summary.baselineLockedIds = baselineLockedIds;

  // Keep valid adversarial tests (exclude INVALID_TEST from failing count)
  const failingAdversarial = redExec.results.filter(
    (r) => r.probe !== 'BASELINE' && (r.status === 'FAIL' || r.status === 'TIMEOUT')
  );

  if (failingAdversarial.length === 0) {
    summary.greenResults = redExec.results.map((r) => ({ ...r, phase: 'GREEN' }));
    summary.notice = 'All generated adversarial probes passed on the original code — no patch required.';
    emit('DONE_GREEN');
    return summary;
  }

  // Stage 4: Root-Cause Diagnosis & Structured Patch (higher reasoning effort, same KV affinity!)
  emit('PATCHING');
  const lockedBaselineTests = allTests.filter((t) => baselineLockedIds.includes(t.id));

  const patchTurn = await callNexusChatStream({
    apiKey,
    region: options.region,
    endpointUrl: options.directEndpointUrl,
    sessionAffinity: sourceHash,
    systemPrompt: sharedSystem,
    userPrompt: buildStage4PatchPrompt({
      targetName,
      baselineTests: lockedBaselineTests,
      failingResults: failingAdversarial,
      allTests,
    }),
    maxTokens: 3800,
    reasoningEffort: 'low',
    turnId: 'stage4_patch',
    wave: 'STAGE_4',
    label: 'Stage 4 · Structured Patch',
    signal: options.signal,
    onTelemetryUpdate: upsertTurn,
  });

  if (patchTurn.circuitBroken) {
    summary.circuitBreakerReason = patchTurn.circuitBreakerReason;
    emit('CIRCUIT_BROKEN');
    return summary;
  }

  let parsedPatch: StructuredPatch | null = extractStructuredPatch(patchTurn.content);
  let patchError = parsedPatch ? '' : 'Model returned unparseable StructuredPatch JSON.';
  let applied = parsedPatch
    ? applyStructuredPatch(options.sourceCode, parsedPatch, targetName, options.filename)
    : { ok: false, error: patchError };

  let remainingFailures: TestExecutionResult[] = [];
  let allGreen = false;

  if (applied.ok && applied.patchedCode && parsedPatch) {
    summary.patch = parsedPatch;
    summary.patchedCode = applied.patchedCode;
    summary.unifiedDiff = applied.unifiedDiff;

    // Stage 5: Real Sandbox Dual-Regression GREEN Phase
    emit('SANDBOX_GREEN');
    const patchedPreflight = preflightSource(applied.patchedCode, targetName);
    if (patchedPreflight.ok) {
      const greenExec = await options.sandboxExecutor({
        sourceCode: applied.patchedCode,
        transpiledCode: patchedPreflight.transpiledCode,
        targetName,
        tests: allTests,
        phase: 'GREEN',
        signal: options.signal,
      });
      summary.greenResults = greenExec.results;
      const gate = evaluateGreenGate(baselineLockedIds, summary.redResults, greenExec.results);
      allGreen = gate.allGreen;
      remainingFailures = gate.remainingFailures;
      if (!allGreen) {
        patchError = gate.baselineIntact
          ? `${remainingFailures.length} adversarial test(s) still failing after patch.`
          : 'Patch broke a locked BASELINE regression test.';
      }
    } else {
      patchError = patchedPreflight.error || 'Patched code failed transpile.';
    }
  } else {
    patchError = applied.error || patchError;
  }

  // Automatic 1x Self-Heal Retry (sharing identical prefix + x-session-affinity!)
  if (!allGreen && !options.signal?.aborted) {
    summary.selfHealUsed = true;
    emit('SELF_HEAL');
    const healTurn = await callNexusChatStream({
      apiKey,
      region: options.region,
      endpointUrl: options.directEndpointUrl,
      sessionAffinity: sourceHash,
      systemPrompt: sharedSystem,
      userPrompt: buildSelfHealPrompt({
        targetName,
        previousPatchError: patchError,
        remainingFailures: remainingFailures.length > 0 ? remainingFailures : failingAdversarial,
        allTests,
      }),
      maxTokens: 3800,
      reasoningEffort: 'low',
      turnId: 'stage5_self_heal',
      wave: 'SELF_HEAL',
      label: 'Stage 5 · Self-Heal Retry',
      signal: options.signal,
      onTelemetryUpdate: upsertTurn,
    });

    if (healTurn.circuitBroken) {
      summary.circuitBreakerReason = healTurn.circuitBreakerReason;
      emit('CIRCUIT_BROKEN');
      return summary;
    }

    const healPatch = extractStructuredPatch(healTurn.content);
    if (healPatch) {
      const healApplied = applyStructuredPatch(
        options.sourceCode,
        healPatch,
        targetName,
        options.filename
      );
      if (healApplied.ok && healApplied.patchedCode) {
        summary.patch = healPatch;
        summary.patchedCode = healApplied.patchedCode;
        summary.unifiedDiff = healApplied.unifiedDiff;

        emit('SANDBOX_GREEN');
        const healPreflight = preflightSource(healApplied.patchedCode, targetName);
        if (healPreflight.ok) {
          const healExec = await options.sandboxExecutor({
            sourceCode: healApplied.patchedCode,
            transpiledCode: healPreflight.transpiledCode,
            targetName,
            tests: allTests,
            phase: 'GREEN',
            signal: options.signal,
          });
          summary.greenResults = healExec.results;
          const gate = evaluateGreenGate(baselineLockedIds, summary.redResults, healExec.results);
          allGreen = gate.allGreen;
        }
      }
    }
  }

  emit(allGreen ? 'DONE_GREEN' : 'DONE_PARTIAL');
  return summary;
}
