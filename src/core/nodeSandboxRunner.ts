import { Worker } from 'node:worker_threads';
import type { TestExecutionResult } from '../types/red2green';
import type { SandboxExecutor } from './sandboxRunner';
import { buildSingleTestWorkerSource, extractAdjustedSourceLine } from './sandboxIframeHtml';
import { validateTestCodeSafety } from './transpiler';

interface RawWorkerMsg {
  status?: 'PASS' | 'FAIL' | 'TIMEOUT' | 'INVALID_TEST';
  durationMs?: number;
  assertionCount?: number;
  errorMessage?: string;
  expected?: string;
  actual?: string;
  stack?: string;
}

/**
 * Node/Vitest isolated sandbox runner using `node:worker_threads` (1 test = 1 fresh OS Worker thread).
 * Mirrors the browser's 1-test-1-fresh-Blob-Worker isolation:
 * - True separate V8 isolate & event loop (so `while(true){}` is cleanly terminated by watchdog).
 * - Fresh `Object.prototype` per test (zero cross-test pollution).
 * - Immediately calls `worker.terminate()` on result, error, or timeout (zero leaked handles).
 */
export const runNodeSandboxSuite: SandboxExecutor = async (req) => {
  const perTestTimeoutMs = req.perTestTimeoutMs ?? 500;
  const sourceLineCount = req.sourceCode.replace(/\r\n/g, '\n').split('\n').length;
  const results: TestExecutionResult[] = [];

  for (const tc of req.tests) {
    const safety = validateTestCodeSafety(tc.testCode);
    if (!safety.ok) {
      results.push({
        id: tc.id,
        probe: tc.probe,
        name: tc.name,
        rationale: tc.rationale,
        status: 'INVALID_TEST',
        durationMs: 0,
        assertionCount: 0,
        errorMessage: safety.error,
        phase: req.phase,
      });
      continue;
    }

    const { workerSource, userCodeStartLine } = buildSingleTestWorkerSource({
      transpiledCode: req.transpiledCode,
      targetName: req.targetName,
      testCode: tc.testCode,
    });

    // Shim Web Worker `self.postMessage` & `self.addEventListener` inside the worker_threads isolate
    const bootstrapHeader = `const { parentPort } = require('node:worker_threads');
const __r2gListeners = Object.create(null);
globalThis.self = globalThis;
globalThis.postMessage = (msg) => parentPort.postMessage(msg);
globalThis.addEventListener = (type, fn) => {
  if (type === 'unhandledrejection') {
    process.on('unhandledRejection', (reason) => fn({ reason }));
  } else {
    (__r2gListeners[type] = __r2gListeners[type] || []).push(fn);
  }
};
`;
    const headerLines = bootstrapHeader.split('\n').length - 1;
    const adjustedStartLine = userCodeStartLine + headerLines;

    const raw = await new Promise<RawWorkerMsg>((resolve) => {
      let settled = false;
      const worker = new Worker(bootstrapHeader + workerSource, { eval: true });

      const finish = (msg: RawWorkerMsg) => {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        worker.removeAllListeners();
        void worker.terminate().finally(() => resolve(msg));
      };

      const timer = setTimeout(() => {
        finish({
          status: 'TIMEOUT',
          durationMs: perTestTimeoutMs,
          assertionCount: 0,
          errorMessage: `Execution exceeded ${perTestTimeoutMs}ms per-test watchdog limit (worker terminated).`,
        });
      }, perTestTimeoutMs);

      worker.on('message', (msg: RawWorkerMsg) => finish(msg));
      worker.on('error', (err: Error) =>
        finish({
          status: 'FAIL',
          durationMs: 0,
          assertionCount: 0,
          errorMessage: err.message || String(err),
          stack: err.stack,
        })
      );
      worker.on('exit', (code: number) => {
        if (!settled) {
          finish({
            status: 'FAIL',
            durationMs: 0,
            assertionCount: 0,
            errorMessage: `Worker exited unexpectedly with code ${code}.`,
          });
        }
      });
    });

    results.push({
      id: tc.id,
      probe: tc.probe,
      name: tc.name,
      rationale: tc.rationale,
      status: raw.status ?? 'FAIL',
      durationMs: typeof raw.durationMs === 'number' ? raw.durationMs : 0,
      assertionCount: typeof raw.assertionCount === 'number' ? raw.assertionCount : 0,
      errorMessage: raw.errorMessage,
      expected: raw.expected,
      actual: raw.actual,
      stack: raw.stack,
      sourceLine: extractAdjustedSourceLine(raw.stack, adjustedStartLine, sourceLineCount),
      phase: req.phase,
    });
  }

  return { results, sandboxMode: 'node' };
};
