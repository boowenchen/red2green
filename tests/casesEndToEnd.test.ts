import { describe, expect, it } from 'vitest';
import { BUILT_IN_CASES } from '../src/data/cases';
import { VERIFIED_TRACES } from '../src/data/verified-traces';
import { runRed2GreenPipeline } from '../src/core/orchestrator';
import { runNodeSandboxSuite } from '../src/core/nodeSandboxRunner';
import { preflightSource } from '../src/core/transpiler';

describe('End-to-End 4 Built-in Cases (RED -> PATCH -> GREEN) & Sandbox Guards', () => {
  it('replays all 4 captured Fireworks Nexus traces with live sandbox RED -> PATCH -> GREEN verification', async () => {
    for (const c of BUILT_IN_CASES) {
      const trace = VERIFIED_TRACES[c.id];
      expect(trace, `Missing verified trace for ${c.id}`).toBeDefined();
      expect(trace.turns.length).toBeGreaterThanOrEqual(4);
      expect(trace.turns.every((t) => t.isOpenWeight)).toBe(true);

      const summary = await runRed2GreenPipeline({
        sourceCode: c.sourceCode,
        filename: c.filename,
        preferredTarget: c.targetName,
        matchedTrace: trace,
        sandboxExecutor: runNodeSandboxSuite,
      });

      expect(summary.mode).toBe('VERIFIED_TRACE');
      expect(summary.stage).toBe('DONE_GREEN');
      expect(summary.baselineLockedIds.length).toBeGreaterThanOrEqual(1);

      const redFails = summary.redResults.filter((r) => r.probe !== 'BASELINE' && r.status === 'FAIL');
      expect(redFails.length, `${c.id} should reproduce >= 1 real RED failures`).toBeGreaterThanOrEqual(1);

      expect(summary.greenResults.every((r) => r.status === 'PASS')).toBe(true);
      expect(summary.unifiedDiff).toContain(`--- a/${c.filename}`);
      expect(summary.unifiedDiff).toContain(`+++ b/${c.filename}`);
    }
  });

  it('switches automatically to LOCAL_SANDBOX mode when user injects a live bug without API key', async () => {
    const c = BUILT_IN_CASES[0];
    const trace = VERIFIED_TRACES[c.id];
    const mutated = c.sourceCode.replace(c.liveBugMutation.search, c.liveBugMutation.replace);
    expect(mutated).not.toBe(c.sourceCode);

    const summary = await runRed2GreenPipeline({
      sourceCode: mutated,
      filename: c.filename,
      preferredTarget: c.targetName,
      matchedTrace: trace,
      activeTestsForLocalMode: trace.tests,
      sandboxExecutor: runNodeSandboxSuite,
    });

    expect(summary.mode).toBe('LOCAL_SANDBOX');
    expect(summary.stage).toBe('DONE_LOCAL');
    // The injected 10x tax bug must break BASELINE tests live in sandbox!
    const failedBaseline = summary.redResults.filter((r) => r.probe === 'BASELINE' && r.status === 'FAIL');
    expect(failedBaseline.length).toBeGreaterThanOrEqual(1);
  });

  it('enforces Zero-Assertion Gate, blocks network APIs, isolates Object.prototype per test, and terminates infinite loops', async () => {
    const src = `export function loopForever() { while (true) {} }
export function polluteProto() { ({} as any).__proto__.pwned = 'YES'; return 'ok'; }
export function checkClean() { return ({} as any).pwned; }
export function tryFetch() { return (globalThis as any).fetch('https://example.com'); }`;
    const pre = preflightSource(src, 'loopForever');
    expect(pre.ok).toBe(true);

    const exec = await runNodeSandboxSuite({
      sourceCode: src,
      transpiledCode: pre.transpiledCode,
      targetName: 'loopForever',
      phase: 'RED',
      perTestTimeoutMs: 120,
      tests: [
        {
          id: 'zero_assert',
          probe: 'EDGE',
          name: 'Zero assertion test must be INVALID_TEST',
          rationale: 'Gate test',
          testCode: 'const x = 1 + 1;',
        },
        {
          id: 'infinite_loop',
          probe: 'SECURITY',
          name: 'Infinite loop times out cleanly',
          rationale: 'Watchdog test',
          testCode: 'target(); expect(true).toBe(true);',
        },
        {
          id: 'proto_pollute',
          probe: 'SECURITY',
          name: 'Pollutes Object.prototype in isolated worker 1',
          rationale: 'Reproduces Case 3',
          testCode: 'exports.polluteProto(); expect(({}).pwned).toBe("YES");',
        },
        {
          id: 'proto_clean_next',
          probe: 'BASELINE',
          name: 'Subsequent test runs in a brand-new clean Realm',
          rationale: '1-test-1-worker isolation',
          testCode: 'expect(exports.checkClean()).toBeUndefined();',
        },
        {
          id: 'fetch_blocked',
          probe: 'SECURITY',
          name: 'Network fetch is irreversibly blocked',
          rationale: 'Lockdown test',
          testCode: 'expect(() => exports.tryFetch()).toThrow(/SANDBOX_BLOCKED/i);',
        },
      ],
    });

    const byId = Object.fromEntries(exec.results.map((r) => [r.id, r]));
    expect(byId.zero_assert.status).toBe('INVALID_TEST');
    expect(byId.infinite_loop.status).toBe('TIMEOUT');
    expect(byId.proto_pollute.status).toBe('PASS');
    expect(byId.proto_clean_next.status).toBe('PASS');
    expect(byId.fetch_blocked.status).toBe('PASS');
  });
});
