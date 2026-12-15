import type { AdversarialTestCase, TestExecutionResult } from '../types/red2green';
import {
  buildNullOriginSandboxHtml,
  buildSingleTestWorkerSource,
  extractAdjustedSourceLine,
} from './sandboxIframeHtml';
import { validateTestCodeSafety } from './transpiler';

export interface SandboxSuiteRequest {
  sourceCode: string;
  transpiledCode: string;
  targetName: string;
  tests: AdversarialTestCase[];
  phase: 'RED' | 'GREEN';
  perTestTimeoutMs?: number;
  suiteTimeoutMs?: number;
  signal?: AbortSignal;
}

export interface SandboxSuiteResponse {
  results: TestExecutionResult[];
  sandboxMode: 'null-origin' | 'cross-site' | 'node';
}

export type SandboxExecutor = (req: SandboxSuiteRequest) => Promise<SandboxSuiteResponse>;

const MAX_IPC_TESTS = 256;
const DEFAULT_PER_TEST_TIMEOUT_MS = 500;
const DEFAULT_SUITE_TIMEOUT_MS = 2000;

interface RawWorkerResult {
  status?: 'PASS' | 'FAIL' | 'TIMEOUT' | 'INVALID_TEST';
  durationMs?: number;
  assertionCount?: number;
  errorMessage?: string;
  expected?: string;
  actual?: string;
  stack?: string;
}

/**
 * Browser 3-layer isolated sandbox manager (v2.1 §4.3):
 * - L1: Null-origin `<iframe sandbox="allow-scripts" srcdoc="...">`; falls back to Cross-Site
 *   `red2green-sandbox.pages.dev` (`sandbox="allow-scripts allow-same-origin"`) if browser blocks
 *   null-origin Blob Workers (e.g. Safari).
 * - Strict `event.source === iframe.contentWindow` and `event.origin` verification;
 *   never uses `targetOrigin: "*"` in Cross-Site mode.
 * - Destroys & rebuilds `<iframe>` whenever a timeout or suite watchdog trips.
 */
export class BrowserSandboxManager {
  private iframe: HTMLIFrameElement | null = null;
  private mode: 'null-origin' | 'cross-site' = 'null-origin';
  private crossSiteUrl: string | null;
  private crossSiteOrigin: string | null = null;
  private reqCounter = 0;

  constructor(crossSiteUrl?: string) {
    const envUrl =
      crossSiteUrl ??
      (typeof import.meta !== 'undefined' &&
      (import.meta as unknown as { env?: Record<string, string | undefined> }).env
        ?.VITE_CROSS_SITE_SANDBOX_URL);
    if (envUrl) {
      try {
        const parsed = new URL(envUrl);
        this.crossSiteUrl = parsed.toString();
        this.crossSiteOrigin = parsed.origin;
      } catch {
        this.crossSiteUrl = null;
      }
    } else {
      this.crossSiteUrl = null;
    }
  }

  public destroy(): void {
    if (this.iframe) {
      try {
        this.iframe.remove();
      } catch {
        // ignore
      }
      this.iframe = null;
    }
  }

  private getExpectedOrigin(): string {
    return this.mode === 'cross-site' && this.crossSiteOrigin ? this.crossSiteOrigin : 'null';
  }

  private getPostTargetOrigin(): string {
    // In null-origin srcdoc mode, browser requires '*' when posting from parent to opaque 'null' origin iframe;
    // in cross-site mode, targetOrigin is strictly locked to the cross-site origin (NEVER '*').
    return this.mode === 'cross-site' && this.crossSiteOrigin ? this.crossSiteOrigin : '*';
  }

  private async mountIframe(mode: 'null-origin' | 'cross-site'): Promise<void> {
    this.destroy();
    this.mode = mode;

    const iframe = document.createElement('iframe');
    iframe.setAttribute('aria-hidden', 'true');
    iframe.style.cssText = 'position:fixed;width:0;height:0;border:0;visibility:hidden;pointer-events:none;';

    if (mode === 'cross-site' && this.crossSiteUrl) {
      iframe.setAttribute('sandbox', 'allow-scripts allow-same-origin');
      iframe.src = this.crossSiteUrl;
    } else {
      iframe.setAttribute('sandbox', 'allow-scripts');
      iframe.srcdoc = buildNullOriginSandboxHtml(window.location.origin);
    }

    const readyPromise = new Promise<void>((resolve, reject) => {
      const timer = window.setTimeout(() => {
        window.removeEventListener('message', onMsg);
        reject(new Error(`Sandbox host (${mode}) initialization timed out.`));
      }, 2000);

      const onMsg = (ev: MessageEvent) => {
        if (ev.source !== iframe.contentWindow) return;
        if (ev.origin !== this.getExpectedOrigin()) return;
        if (ev.data && ev.data.type === 'RED2GREEN_HOST_READY') {
          window.clearTimeout(timer);
          window.removeEventListener('message', onMsg);
          resolve();
        }
      };
      window.addEventListener('message', onMsg);
    });

    document.body.appendChild(iframe);
    this.iframe = iframe;
    await readyPromise;
  }

  private async probeWorkerSupport(): Promise<boolean> {
    if (!this.iframe || !this.iframe.contentWindow) return false;
    const requestId = `ping_${++this.reqCounter}`;
    return new Promise<boolean>((resolve) => {
      const timer = window.setTimeout(() => {
        window.removeEventListener('message', onMsg);
        resolve(false);
      }, 1000);

      const onMsg = (ev: MessageEvent) => {
        if (ev.source !== this.iframe?.contentWindow) return;
        if (ev.origin !== this.getExpectedOrigin()) return;
        if (ev.data && ev.data.type === 'RED2GREEN_PONG' && ev.data.requestId === requestId) {
          window.clearTimeout(timer);
          window.removeEventListener('message', onMsg);
          resolve(Boolean(ev.data.ok));
        }
      };

      window.addEventListener('message', onMsg);
      this.iframe!.contentWindow!.postMessage(
        { type: 'RED2GREEN_PING', requestId },
        this.getPostTargetOrigin()
      );
    });
  }

  private async ensureReady(): Promise<void> {
    if (this.iframe && this.iframe.isConnected && this.iframe.contentWindow) {
      return;
    }
    try {
      await this.mountIframe('null-origin');
      const ok = await this.probeWorkerSupport();
      if (ok) return;
    } catch {
      // Fall through to cross-site if configured
    }

    if (this.crossSiteUrl) {
      await this.mountIframe('cross-site');
      const ok = await this.probeWorkerSupport();
      if (ok) return;
    }

    throw new Error(
      'Browser blocked isolated Blob Worker execution inside sandbox iframe. Enable cross-site sandbox host or use Chrome/Edge/Firefox.'
    );
  }

  private async execSingleTest(params: {
    workerSource: string;
    timeoutMs: number;
    signal?: AbortSignal;
  }): Promise<RawWorkerResult> {
    await this.ensureReady();
    if (!this.iframe || !this.iframe.contentWindow) {
      return { status: 'FAIL', durationMs: 0, assertionCount: 0, errorMessage: 'Sandbox iframe unavailable.' };
    }

    const requestId = `exec_${++this.reqCounter}`;
    return new Promise<RawWorkerResult>((resolve) => {
      let settled = false;
      const finish = (res: RawWorkerResult, rebuildIframe = false) => {
        if (settled) return;
        settled = true;
        window.clearTimeout(outerTimer);
        window.removeEventListener('message', onMsg);
        params.signal?.removeEventListener('abort', onAbort);
        if (rebuildIframe) {
          this.destroy();
        }
        resolve(res);
      };

      const onAbort = () => {
        finish(
          {
            status: 'TIMEOUT',
            durationMs: 0,
            assertionCount: 0,
            errorMessage: 'Run aborted by user.',
          },
          true
        );
      };

      const outerTimer = window.setTimeout(() => {
        finish(
          {
            status: 'TIMEOUT',
            durationMs: params.timeoutMs,
            assertionCount: 0,
            errorMessage: `Host watchdog terminated sandbox iframe after ${params.timeoutMs + 150}ms.`,
          },
          true
        );
      }, params.timeoutMs + 150);

      const onMsg = (ev: MessageEvent) => {
        if (ev.source !== this.iframe?.contentWindow) return;
        if (ev.origin !== this.getExpectedOrigin()) return;
        if (ev.data && ev.data.type === 'RED2GREEN_TEST_RESULT' && ev.data.requestId === requestId) {
          const r = (ev.data.result || {}) as RawWorkerResult;
          finish(r, r.status === 'TIMEOUT');
        }
      };

      params.signal?.addEventListener('abort', onAbort, { once: true });
      window.addEventListener('message', onMsg);
      this.iframe!.contentWindow!.postMessage(
        {
          type: 'RED2GREEN_EXEC_TEST',
          requestId,
          workerSource: params.workerSource,
          timeoutMs: params.timeoutMs,
        },
        this.getPostTargetOrigin()
      );
    });
  }

  public runSuite: SandboxExecutor = async (req) => {
    const perTestTimeoutMs = req.perTestTimeoutMs ?? DEFAULT_PER_TEST_TIMEOUT_MS;
    const suiteTimeoutMs = req.suiteTimeoutMs ?? DEFAULT_SUITE_TIMEOUT_MS;
    const boundedTests = req.tests.slice(0, MAX_IPC_TESTS);
    const sourceLineCount = req.sourceCode.replace(/\r\n/g, '\n').split('\n').length;
    const suiteStart = performance.now();
    const results: TestExecutionResult[] = [];

    for (const tc of boundedTests) {
      if (req.signal?.aborted) {
        results.push({
          id: tc.id,
          probe: tc.probe,
          name: tc.name,
          rationale: tc.rationale,
          status: 'TIMEOUT',
          durationMs: 0,
          assertionCount: 0,
          errorMessage: 'Aborted before execution.',
          phase: req.phase,
        });
        continue;
      }

      const elapsedSuite = performance.now() - suiteStart;
      if (elapsedSuite >= suiteTimeoutMs) {
        this.destroy();
        results.push({
          id: tc.id,
          probe: tc.probe,
          name: tc.name,
          rationale: tc.rationale,
          status: 'TIMEOUT',
          durationMs: 0,
          assertionCount: 0,
          errorMessage: `Suite watchdog (${suiteTimeoutMs}ms) reached; iframe destroyed and reset.`,
          phase: req.phase,
        });
        continue;
      }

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

      const remainingSuiteMs = Math.max(80, Math.floor(suiteTimeoutMs - elapsedSuite));
      const effectiveTimeout = Math.min(perTestTimeoutMs, remainingSuiteMs);

      const { workerSource, userCodeStartLine } = buildSingleTestWorkerSource({
        transpiledCode: req.transpiledCode,
        targetName: req.targetName,
        testCode: tc.testCode,
      });

      const raw = await this.execSingleTest({
        workerSource,
        timeoutMs: effectiveTimeout,
        signal: req.signal,
      });

      const sourceLine = extractAdjustedSourceLine(raw.stack, userCodeStartLine, sourceLineCount);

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
        sourceLine,
        phase: req.phase,
      });
    }

    return { results, sandboxMode: this.mode };
  };
}
