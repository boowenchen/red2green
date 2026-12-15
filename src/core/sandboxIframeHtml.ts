/**
 * Generates:
 * 1. L1/L2 Null-Origin `<iframe sandbox="allow-scripts" srcdoc="...">` host HTML
 * 2. L3 Classic Blob Worker source for 1 test = 1 fresh Worker Realm (terminated on completion/timeout)
 */

const USER_CODE_START_MARKER = '// __RED2GREEN_USER_CODE_START__';

export function buildSingleTestWorkerSource(params: {
  transpiledCode: string;
  targetName: string;
  testCode: string;
}): { workerSource: string; userCodeStartLine: number } {
  // Preamble locks down escape surfaces while keeping Object.prototype unfrozen
  // so Case 3 (__proto__ pollution) genuinely reproduces inside this disposable Worker Realm.
  const preamble = `'use strict';
(function () {
  const _postMessage = self.postMessage.bind(self);
  const _JSON = { stringify: JSON.stringify };
  const _Promise = Promise;
  const _defineProperty = Object.defineProperty;
  const _getPrototypeOf = Object.getPrototypeOf;
  const _now = typeof performance !== 'undefined' && performance.now ? performance.now.bind(performance) : Date.now.bind(Date);
  const _Error = Error;
  const _ObjectKeys = Object.keys;
  const _ArrayIsArray = Array.isArray;

  const BLOCKED_APIS = [
    'fetch', 'XMLHttpRequest', 'WebSocket', 'EventSource', 'WebTransport',
    'importScripts', 'Worker', 'SharedWorker', 'BroadcastChannel',
    'indexedDB', 'caches', 'openDatabase', 'FileSystemSyncAccessHandle'
  ];

  function makeBlocked(name) {
    return function blockedSandboxApi() {
      throw new _Error('SANDBOX_BLOCKED: ' + name + ' is disabled inside Red2Green isolated sandbox.');
    };
  }

  function lockDownHost(obj) {
    let cur = obj;
    const seen = [];
    while (cur && cur !== Object.prototype && seen.indexOf(cur) === -1) {
      seen.push(cur);
      for (let i = 0; i < BLOCKED_APIS.length; i++) {
        const api = BLOCKED_APIS[i];
        try {
          if (api in cur) {
            _defineProperty(cur, api, {
              value: makeBlocked(api),
              writable: false,
              configurable: false,
              enumerable: false,
            });
          }
        } catch {}
      }
      cur = _getPrototypeOf(cur);
    }
    for (let i = 0; i < BLOCKED_APIS.length; i++) {
      const api = BLOCKED_APIS[i];
      try {
        _defineProperty(self, api, {
          value: makeBlocked(api),
          writable: false,
          configurable: false,
          enumerable: false,
        });
      } catch {}
    }
    try {
      if (typeof navigator !== 'undefined' && navigator) {
        const navBlocked = ['storage', 'locks', 'sendBeacon', 'serviceWorker', 'clipboard'];
        for (let i = 0; i < navBlocked.length; i++) {
          try {
            _defineProperty(navigator, navBlocked[i], {
              value: undefined,
              writable: false,
              configurable: false,
            });
          } catch {}
        }
      }
    } catch {}
  }

  lockDownHost(self);

  function safeFormat(val, depth) {
    if (depth === undefined) depth = 0;
    if (depth > 4) return '[MaxDepth]';
    if (val === undefined) return 'undefined';
    if (val === null) return 'null';
    if (typeof val === 'number') return Object.is(val, -0) ? '-0' : String(val);
    if (typeof val === 'string') return _JSON.stringify(val.length > 200 ? val.slice(0, 200) + '...' : val);
    if (typeof val === 'boolean' || typeof val === 'bigint') return String(val);
    if (typeof val === 'function') return '[Function ' + (val.name || 'anonymous') + ']';
    if (val instanceof Date) return isNaN(val.getTime()) ? 'Invalid Date' : val.toISOString();
    if (val instanceof Error) return val.name + ': ' + val.message;
    try {
      const s = _JSON.stringify(val);
      if (s && s.length > 280) return s.slice(0, 280) + '...';
      return s || String(val);
    } catch {
      return String(val);
    }
  }

  function deepEqual(a, b, seen) {
    if (Object.is(a, b)) return true;
    if (a === null || b === null || typeof a !== 'object' || typeof b !== 'object') return false;
    if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
    if (a instanceof RegExp && b instanceof RegExp) return a.source === b.source && a.flags === b.flags;
    if (_ArrayIsArray(a) !== _ArrayIsArray(b)) return false;
    if (!seen) seen = new Map();
    if (seen.get(a) === b) return true;
    seen.set(a, b);
    if (_ArrayIsArray(a)) {
      if (a.length !== b.length) return false;
      for (let i = 0; i < a.length; i++) {
        if (!deepEqual(a[i], b[i], seen)) return false;
      }
      return true;
    }
    const keysA = _ObjectKeys(a);
    const keysB = _ObjectKeys(b);
    if (keysA.length !== keysB.length) return false;
    for (let i = 0; i < keysA.length; i++) {
      const k = keysA[i];
      if (!Object.prototype.hasOwnProperty.call(b, k)) return false;
      if (!deepEqual(a[k], b[k], seen)) return false;
    }
    return true;
  }

  class AssertionFailure extends _Error {
    constructor(message, expected, actual) {
      super(message);
      this.name = 'AssertionFailure';
      this.expected = expected;
      this.actual = actual;
    }
  }

  let assertionCount = 0;
  let pendingAsyncAssertions = 0;
  let unhandledReason = null;

  self.addEventListener('unhandledrejection', function (ev) {
    unhandledReason = ev && ev.reason ? (ev.reason.message || String(ev.reason)) : 'Unhandled Promise rejection';
  });

  function checkErrorMatch(err, expected) {
    if (expected === undefined) return true;
    const msg = err && err.message ? String(err.message) : String(err);
    if (expected instanceof RegExp) return expected.test(msg);
    if (typeof expected === 'string') return msg.toLowerCase().includes(expected.toLowerCase());
    if (typeof expected === 'function') return err instanceof expected;
    return true;
  }

  function createMatchers(received, negated) {
    const check = (pass, message, expectedVal) => {
      assertionCount++;
      const ok = negated ? !pass : pass;
      if (!ok) {
        throw new AssertionFailure(
          negated ? 'Expected NOT: ' + message : message,
          expectedVal !== undefined ? safeFormat(expectedVal) : undefined,
          safeFormat(received)
        );
      }
    };

    const api = {
      toBe(expected) {
        check(Object.is(received, expected), 'Expected ' + safeFormat(received) + ' to be ' + safeFormat(expected), expected);
      },
      toEqual(expected) {
        check(deepEqual(received, expected), 'Expected ' + safeFormat(received) + ' to equal ' + safeFormat(expected), expected);
      },
      toStrictEqual(expected) {
        check(deepEqual(received, expected), 'Expected ' + safeFormat(received) + ' to strictly equal ' + safeFormat(expected), expected);
      },
      toBeCloseTo(expected, numDigits) {
        const digits = numDigits === undefined ? 2 : numDigits;
        const pass = typeof received === 'number' && typeof expected === 'number' && Math.abs(received - expected) < Math.pow(10, -digits) / 2;
        check(pass, 'Expected ' + safeFormat(received) + ' to be close to ' + safeFormat(expected) + ' (precision ' + digits + ')', expected);
      },
      toBeTruthy() {
        check(Boolean(received), 'Expected ' + safeFormat(received) + ' to be truthy', true);
      },
      toBeFalsy() {
        check(!Boolean(received), 'Expected ' + safeFormat(received) + ' to be falsy', false);
      },
      toBeNull() {
        check(received === null, 'Expected ' + safeFormat(received) + ' to be null', null);
      },
      toBeDefined() {
        check(received !== undefined, 'Expected value to be defined', 'defined');
      },
      toBeUndefined() {
        check(received === undefined, 'Expected ' + safeFormat(received) + ' to be undefined', undefined);
      },
      toBeNaN() {
        check(typeof received === 'number' && Number.isNaN(received), 'Expected ' + safeFormat(received) + ' to be NaN', NaN);
      },
      toBeGreaterThan(n) {
        check(typeof received === 'number' && received > n, 'Expected ' + safeFormat(received) + ' > ' + n, '> ' + n);
      },
      toBeGreaterThanOrEqual(n) {
        check(typeof received === 'number' && received >= n, 'Expected ' + safeFormat(received) + ' >= ' + n, '>= ' + n);
      },
      toBeLessThan(n) {
        check(typeof received === 'number' && received < n, 'Expected ' + safeFormat(received) + ' < ' + n, '< ' + n);
      },
      toBeLessThanOrEqual(n) {
        check(typeof received === 'number' && received <= n, 'Expected ' + safeFormat(received) + ' <= ' + n, '<= ' + n);
      },
      toContain(item) {
        let pass = false;
        if (typeof received === 'string') pass = received.includes(String(item));
        else if (_ArrayIsArray(received)) pass = received.some((x) => deepEqual(x, item));
        check(pass, 'Expected ' + safeFormat(received) + ' to contain ' + safeFormat(item), item);
      },
      toHaveLength(len) {
        const actualLen = received && typeof received.length === 'number' ? received.length : -1;
        check(actualLen === len, 'Expected length ' + actualLen + ' to be ' + len, len);
      },
      toMatch(pattern) {
        const pass = typeof received === 'string' && (pattern instanceof RegExp ? pattern.test(received) : received.includes(String(pattern)));
        check(pass, 'Expected ' + safeFormat(received) + ' to match ' + String(pattern), String(pattern));
      },
      toThrow(expected) {
        if (typeof received !== 'function') {
          check(false, 'Expected a function for toThrow(), got ' + typeof received, 'function');
          return;
        }
        let threw = false;
        let caught = null;
        try {
          received();
        } catch (err) {
          threw = true;
          caught = err;
        }
        const pass = threw && checkErrorMatch(caught, expected);
        check(
          pass,
          threw
            ? 'Function threw "' + (caught && caught.message ? caught.message : String(caught)) + '" which did not match ' + String(expected)
            : 'Expected function to throw' + (expected ? ' matching ' + String(expected) : ''),
          expected ? String(expected) : 'Error'
        );
      },
    };

    if (!negated) {
      api.not = createMatchers(received, true);
      api.rejects = {
        toThrow(expected) {
          pendingAsyncAssertions++;
          return _Promise.resolve(received).then(
            (val) => {
              pendingAsyncAssertions--;
              assertionCount++;
              throw new AssertionFailure(
                'Expected promise to reject' + (expected ? ' matching ' + String(expected) : '') + ', but it resolved with ' + safeFormat(val),
                expected ? String(expected) : 'Rejection',
                safeFormat(val)
              );
            },
            (err) => {
              pendingAsyncAssertions--;
              assertionCount++;
              if (!checkErrorMatch(err, expected)) {
                throw new AssertionFailure(
                  'Promise rejected with "' + (err && err.message ? err.message : String(err)) + '", expected ' + String(expected),
                  String(expected),
                  String(err && err.message ? err.message : err)
                );
              }
            }
          );
        },
      };
      api.resolves = {
        toBe(expected) {
          pendingAsyncAssertions++;
          return _Promise.resolve(received).then((val) => {
            pendingAsyncAssertions--;
            createMatchers(val, false).toBe(expected);
          });
        },
        toEqual(expected) {
          pendingAsyncAssertions++;
          return _Promise.resolve(received).then((val) => {
            pendingAsyncAssertions--;
            createMatchers(val, false).toEqual(expected);
          });
        },
      };
    }

    return api;
  }

  function expect(received) {
    return createMatchers(received, false);
  }

  function assert(condition, message) {
    assertionCount++;
    if (!condition) {
      throw new AssertionFailure(message || 'assert() failed', 'truthy', safeFormat(condition));
    }
  }

  const exports = {};
  const module = { exports };
  const tStart = _now();
  try {
    ${USER_CODE_START_MARKER}
`;

  const userCodeStartLine = preamble.split('\n').length;

  const epilogue = `
    // Resolve target symbol
    const __targetName = ${JSON.stringify(params.targetName)};
    let __target = exports[__targetName];
    if (__target === undefined && module.exports && typeof module.exports === 'object' && __targetName in module.exports) {
      __target = module.exports[__targetName];
    }
    if (__target === undefined && typeof module.exports === 'function') {
      __target = module.exports;
    }
    if (__target === undefined && exports.default !== undefined) {
      __target = exports.default;
    }
    if (__target === undefined) {
      __target = exports;
    }

    const __runTest = async function (target, exports, expect, assert) {
${params.testCode}
    };

    _Promise.resolve()
      .then(() => __runTest(__target, exports, expect, assert))
      .then(() => new _Promise((resolve) => setTimeout(resolve, 0)))
      .then(() => {
        const durationMs = Math.max(0, Math.round((_now() - tStart) * 10) / 10);
        if (unhandledReason) {
          _postMessage({
            status: 'FAIL',
            durationMs,
            assertionCount,
            errorMessage: 'Unhandled promise rejection: ' + String(unhandledReason).slice(0, 300),
          });
          return;
        }
        if (pendingAsyncAssertions > 0) {
          _postMessage({
            status: 'INVALID_TEST',
            durationMs,
            assertionCount,
            errorMessage: 'Unawaited async assertion detected (' + pendingAsyncAssertions + ' pending expect(...).rejects/resolves). Always await async assertions.',
          });
          return;
        }
        if (assertionCount === 0) {
          _postMessage({
            status: 'INVALID_TEST',
            durationMs,
            assertionCount: 0,
            errorMessage: 'Zero-Assertion Gate: test completed without executing any expect() or assert() call.',
          });
          return;
        }
        _postMessage({
          status: 'PASS',
          durationMs,
          assertionCount,
        });
      })
      .catch((err) => {
        const durationMs = Math.max(0, Math.round((_now() - tStart) * 10) / 10);
        const rawStack = err && err.stack ? String(err.stack).slice(0, 1200) : '';
        _postMessage({
          status: 'FAIL',
          durationMs,
          assertionCount,
          errorMessage: err && err.message ? String(err.message).slice(0, 400) : String(err).slice(0, 400),
          expected: err && err.expected !== undefined ? String(err.expected).slice(0, 240) : undefined,
          actual: err && err.actual !== undefined ? String(err.actual).slice(0, 240) : undefined,
          stack: rawStack,
        });
      });
  } catch (syncErr) {
    const durationMs = Math.max(0, Math.round((_now() - tStart) * 10) / 10);
    _postMessage({
      status: 'FAIL',
      durationMs,
      assertionCount,
      errorMessage: syncErr && syncErr.message ? String(syncErr.message).slice(0, 400) : String(syncErr).slice(0, 400),
      stack: syncErr && syncErr.stack ? String(syncErr.stack).slice(0, 1200) : '',
    });
  }
})();
`;

  return {
    workerSource: `${preamble}${params.transpiledCode}\n${epilogue}`,
    userCodeStartLine,
  };
}

/**
 * Extracts and adjusts the user source line number from a worker stack trace
 * by subtracting the exact preamble line offset.
 */
export function extractAdjustedSourceLine(
  stack: string | undefined,
  userCodeStartLine: number,
  userLineCount: number
): number | undefined {
  if (!stack) return undefined;
  const matches = stack.matchAll(/:(\d+):(\d+)/g);
  for (const m of matches) {
    const rawLine = Number(m[1]);
    if (Number.isFinite(rawLine) && rawLine >= userCodeStartLine) {
      const adjusted = rawLine - userCodeStartLine + 1;
      if (adjusted >= 1 && adjusted <= userLineCount) {
        return adjusted;
      }
    }
  }
  return undefined;
}

/**
 * Generates L1/L2 Null-Origin `srcdoc` HTML (for `<iframe sandbox="allow-scripts">`).
 * Strictly verifies `ev.source === window.parent` and spawns 1 fresh Blob Worker per test,
 * terminating it immediately on result or timeout.
 */
export function buildNullOriginSandboxHtml(parentOrigin: string): string {
  const safeParentOrigin = JSON.stringify(parentOrigin);
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="UTF-8" />
  <meta http-equiv="Content-Security-Policy" content="default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; child-src blob:; connect-src 'none'; form-action 'none'; base-uri 'none';" />
  <title>Red2Green Null-Origin Sandbox</title>
</head>
<body>
<script>
(function () {
  'use strict';
  const PARENT_ORIGIN = ${safeParentOrigin};
  let activeWorker = null;
  let activeUrl = null;

  function cleanup() {
    if (activeWorker) {
      try { activeWorker.terminate(); } catch {}
      activeWorker = null;
    }
    if (activeUrl) {
      try { URL.revokeObjectURL(activeUrl); } catch {}
      activeUrl = null;
    }
  }

  window.addEventListener('message', function (ev) {
    if (ev.source !== window.parent) return;
    if (ev.origin !== PARENT_ORIGIN) return;
    const msg = ev.data;
    if (!msg || typeof msg !== 'object') return;

    if (msg.type === 'RED2GREEN_PING') {
      try {
        const blob = new Blob(['self.postMessage({ok:true});'], { type: 'application/javascript' });
        const url = URL.createObjectURL(blob);
        const w = new Worker(url);
        w.onmessage = function () {
          w.terminate();
          URL.revokeObjectURL(url);
          window.parent.postMessage({ type: 'RED2GREEN_PONG', requestId: msg.requestId, ok: true, mode: 'null-origin' }, PARENT_ORIGIN);
        };
        w.onerror = function (err) {
          w.terminate();
          URL.revokeObjectURL(url);
          window.parent.postMessage({ type: 'RED2GREEN_PONG', requestId: msg.requestId, ok: false, error: String(err.message || err) }, PARENT_ORIGIN);
        };
      } catch (err) {
        window.parent.postMessage({ type: 'RED2GREEN_PONG', requestId: msg.requestId, ok: false, error: String(err && err.message || err) }, PARENT_ORIGIN);
      }
      return;
    }

    if (msg.type !== 'RED2GREEN_EXEC_TEST') return;
    cleanup();
    const { requestId, workerSource, timeoutMs } = msg;
    const clampedTimeout = Math.min(Math.max(Number(timeoutMs) || 500, 50), 1500);
    let settled = false;

    try {
      const blob = new Blob([String(workerSource || '')], { type: 'application/javascript' });
      activeUrl = URL.createObjectURL(blob);
      activeWorker = new Worker(activeUrl);

      const timer = setTimeout(function () {
        if (settled) return;
        settled = true;
        cleanup();
        window.parent.postMessage({
          type: 'RED2GREEN_TEST_RESULT',
          requestId,
          result: {
            status: 'TIMEOUT',
            durationMs: clampedTimeout,
            assertionCount: 0,
            errorMessage: 'Execution exceeded ' + clampedTimeout + 'ms per-test watchdog limit (worker terminated).',
          },
        }, PARENT_ORIGIN);
      }, clampedTimeout);

      activeWorker.onmessage = function (workerEv) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        window.parent.postMessage({
          type: 'RED2GREEN_TEST_RESULT',
          requestId,
          result: workerEv.data,
        }, PARENT_ORIGIN);
      };

      activeWorker.onerror = function (workerErr) {
        if (settled) return;
        settled = true;
        clearTimeout(timer);
        cleanup();
        window.parent.postMessage({
          type: 'RED2GREEN_TEST_RESULT',
          requestId,
          result: {
            status: 'FAIL',
            durationMs: 0,
            assertionCount: 0,
            errorMessage: String(workerErr.message || 'Worker runtime error'),
          },
        }, PARENT_ORIGIN);
      };
    } catch (err) {
      cleanup();
      window.parent.postMessage({
        type: 'RED2GREEN_TEST_RESULT',
        requestId,
        result: {
          status: 'FAIL',
          durationMs: 0,
          assertionCount: 0,
          errorMessage: 'Sandbox worker launch failed: ' + String(err && err.message || err),
        },
      }, PARENT_ORIGIN);
    }
  });

  window.parent.postMessage({ type: 'RED2GREEN_HOST_READY', mode: 'null-origin' }, PARENT_ORIGIN);
})();
</script>
</body>
</html>`;
}
