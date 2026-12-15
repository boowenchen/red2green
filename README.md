# Red2Green

**Sub-10s Adversarial Execution & Auto-Patch Sandbox — Powered by Fireworks Nexus Auto (Open-Weight Only)**

> **Live Workbench:** https://red2green.pages.dev  
> **Cross-Site OOPIF Sandbox Host:** https://red2green-sandbox.pages.dev  
> **Public Repository:** https://github.com/boowenchen/red2green  
> **90s Demo Script & Production Spec:** [DEMO-SCRIPT-90S.md](./DEMO-SCRIPT-90S.md)

| Submission Field (Rules §6) | Value |
|---|---|
| **Event** | Fireworks Ultra-Fast Buildathon |
| **Builder** | Boowen Chen (Solo) |
| **Track** | Indie Track |
| **Coding Agent** | Codex CLI (via Fireworks Nexus Auto) |
| **Model Option** | **Open-weight models only** (`0` closed-weight turns verified) |
| **Live Hosting** | Cloudflare Pages + Pages Functions (`$0` free tier, zero embedded developer keys) |

---

## What It Does

Generating 100 lines of TypeScript with AI takes 3 seconds — proving it does not fail under race conditions, prototype pollution, floating-point drift, or month-end UTC rollovers (without breaking happy-path behavior) takes 30 minutes. With traditional ~65 tok/s models, a 5-stage adversarial probe → sandbox execution → patch → regression loop stalls for over a minute, breaking developer flow.

**Red2Green** turns that entire verification loop into an interactive sub-10-second workbench powered by **Fireworks Nexus Auto (`model: "auto"`, open-weight only)**:

1. **Pre-flight (`<5 ms`)**: Transpiles TypeScript with `sucrase(["typescript", "imports"])` (never enabling `"jsx"`, so generics `<T>(x: T)` never fail) and validates syntax, symbol exports, external `require()` blocks, and static dense OOM bombs via `acorn`.
2. **Wave 0 Cache Primer (`x-session-affinity` + `prompt_cache_key`)**: Warms the Fireworks KV Prefix Cache with a fixed byte-identical system prefix + source code while generating `BASELINE` (happy-path) and `EDGE` tests.
3. **Wave 1 Parallel Fan-Out (Warm KV Cache)**: Fires 3 concurrent adversarial probes (`SECURITY`, `CONCURRENCY`, `INVARIANT`) sharing the exact same prefix and session affinity key, measuring **Per-Model Cache Hit %**.
4. **3-Layer Isolated Browser Sandbox (Stage 3 — BASELINE LOCK + RED)**:
   - **L1**: Null-Origin `<iframe sandbox="allow-scripts" srcdoc="...">` with automatic Cross-Site OOPIF fallback (`sandbox-host/` deployed to `red2green-sandbox.pages.dev` with `sandbox="allow-scripts allow-same-origin"`, strict `event.origin` + `event.source` validation, and HTTP `frame-ancestors` CSP).
   - **L2**: Strict CSP (`default-src 'none'; script-src 'unsafe-inline' 'unsafe-eval' blob:; worker-src blob:; connect-src 'none'; form-action 'none'; base-uri 'none'`).
   - **L3**: **1 Test = 1 Fresh Classic Blob Worker** (terminated immediately on completion or `500 ms` per-test / `2000 ms` suite watchdog). Irreversibly locks down network/escape APIs (`fetch`, `XHR`, `WebSocket`, `EventSource`, `WebTransport`, `importScripts`, `Worker`, `SharedWorker`, `BroadcastChannel`, `indexedDB`, `caches`, `navigator.storage/locks/sendBeacon`) while intentionally leaving `Object.prototype` unfrozen inside each disposable Worker Realm so Case 3 (`__proto__` pollution) genuinely reproduces without leaking across tests.
   - **6 Execution Guardrails**: `async/await` support, Zero-Assertion Gate (`0` assertions → `INVALID_TEST`), unawaited async assertion detection, Vitest-compatible `expect`/`assert`, per-test fresh Worker Realm isolation, and preamble line-offset deduction for click-to-line CodeMirror highlighting.
5. **Structured Patch + Dual-Regression GREEN (Stage 4–5 + 1× Self-Heal Retry)**:
   - Never asks LLMs to hand-calculate Unified Diff line numbers. Emits a `StructuredPatch` (`hunks` or `full_rewrite`), validates against Anti-Ellipsis & No-Op guards, applies via a 3-tier unique matcher (`exact → trimEnd → indent-shift`), computes a 100% standard Git Unified Diff client-side via `diff`, verifies `sucrase + acorn` symbol integrity, and re-runs **all locked BASELINE tests + all adversarial tests** in the real sandbox.
   - Export one-click `.patch` (`git apply`-ready) and standalone `.test.ts` Vitest suites.

---

## Architecture

```text
┌─────────────────────────────────────────────────────────────────────────┐
│ Browser Workbench (Vite + React 19 + TS + CodeMirror 6 + sucrase/acorn) │
│                                                                         │
│  [4 Built-in Cases / GitHub Raw / Paste] ─► Pre-flight AST (<5ms)       │
│        │                                                                │
│        ├─► VERIFIED TRACE (No Key, matching SHA-256)                    │
│        │     Replays real captured Nexus telemetry + runs Stage 3 & 5   │
│        │     LIVE in 3-layer browser sandbox (0 /api/* requests)        │
│        ├─► LOCAL SANDBOX (No Key, edited code / "Inject Live Bug")      │
│        │     Runs live sandbox tests directly against edited code       │
│        └─► LIVE NEXUS (BYOK in sessionStorage, Global/US region)        │
│              SSE Parser (reasoning_content + trailing choices:[] usage) │
│              + Per-Chunk Open-Weight Closed-Model Circuit Breaker       │
└──────────────────────────┬───────────────────────────┬──────────────────┘
                           │                           │
            Zero-Copy SSE  ▼                           ▼ postMessage (strict origin)
┌────────────────────────────────────┐   ┌────────────────────────────────┐
│ Cloudflare Pages Functions (/api)  │   │ 3-Layer Isolated Sandbox       │
│ • /api/nexus/chat (Zero-Copy SSE,  │   │ • L1 Null-Origin / Cross-Site  │
│   128KB cap, model:"auto" lock,    │   │ • L2 CSP connect-src 'none'    │
│   strips closed-provider headers)  │   │ • L3 1-Test-1-Fresh-Blob-Worker│
│ • /api/nexus/accounts              │   │      + 500ms/2000ms Watchdog   │
│ • /api/nexus/savings (Protobuf     │   └────────────────────────────────┘
│   Money + accountId traversal lock)│
│ • /api/github-raw (SSRF + redirect │
│   error + 100KB + binary NUL lock) │
└──────────────────┬─────────────────┘
                   ▼
   https://[us.]api.fireworks.ai/inference/v1/chat/completions
   (model: "auto" · x-session-affinity · prompt_cache_key)
```

---

## Built-In Real-World Verification Cases (Cross-Timezone Deterministic)

Every default case runs **Stage 3 (RED) and Stage 5 (GREEN) live in your browser's 3-layer sandbox** with zero API key required, paired with authentic sanitized Fireworks Nexus (`model: "auto"`, open-weight only) captured traces (`2026-12-15T02:11–02:12Z`, `0` closed-weight turns):

| # | Case | Real Bugs Reproduced in Live Sandbox | Measured Wall Time | Peak TPS | Peak KV Hit | RED → GREEN | Est. Run Cost* |
|---|---|---|---:|---:|---:|---|---:|
| **01** | **Checkout Pricing & Coupon Engine** (`checkoutPricing.ts`) | Oversized fixed coupons & stacked percent coupons driving totals below `$0`, negative coupon value inflation, negative quantity bypass | `11.25s` | `1,326 tok/s` | `83.9%` | `6 RED` → **`8/8 GREEN`** | `$0.0084` |
| **02** | **Async Wallet Ledger Transfer** (`walletLedger.ts`) | Concurrent `Promise.allSettled` TOCTOU double-spend on `createLedger()`, opposite-direction race corruption, negative reverse-transfer minting, `NaN` poisoning | **`9.54s`** | **`1,586 tok/s`** | **`84.9%`** | `7 RED` → **`9/9 GREEN`** | **`$0.0086`** |
| **03** | **RBAC Path & Token Guard** (`rbacGuard.ts`) | `/public/../admin/users` path traversal, prefix segment-boundary bypass (`/publicity` matching `/public`), prototype-inherited `toString`/`constructor` role crash | `11.26s` | **`1,661 tok/s`** | `83.7%` | `3 RED` → **`5/5 GREEN`** | `$0.0099` |
| **04** | **Recurring Billing Date Scheduler** (`billingScheduler.ts`) | Pure-UTC + explicit `utcOffsetMinutes` (zero local-TZ drift): `Jan 31 + 1m → Mar 02/03` overflow, leap-year `Feb 29`, negative cycle rewind, malformed anchor `RangeError` | **`9.57s`** | `1,287 tok/s` | **`85.1%`** | `7 RED` → **`9/9 GREEN`** | `$0.0076` |

*\*Measured wall time, TPS, and KV cache hit rates come directly from live Fireworks Nexus `model: "auto"` responses (`deepseek-v4p1-flash-1017-ultrafast`, see `src/data/verified-traces.ts` and `src/data/build-proof.json`). Run cost and `~65 tok/s` reference tracks are explicitly labeled as calculated estimates from SSE `usage` tokens (Rules §8).*

---

## Open-Weight Compliance & Honest Telemetry (Rules §4 & §8)

- **Strict Open-Weight Circuit Breaker**: Every `/api/nexus/chat` request locks `model: "auto"` and strips `x-openai-api-key`, `x-anthropic-api-key`, `x-api-key`, and `Cookie`. Every SSE chunk and `x-firerouter-served-model` header is validated against `/(^|\/)(claude-|gpt-(?!oss)|o[134](?:-|$)|chatgpt-|bedrock\/)/i`. If an account has a closed-weight provider key attached, execution immediately halts with `NON-OPEN-WEIGHT ROUTE DETECTED`.
- **Measured vs. Estimated Reference**:
  - **Measured**: Live streaming `TTFT`, `TTFA`, `TPS`, `cached_tokens`, `reasoning_tokens`, and captured trace metrics (`UTC` timestamp + `x-request-id`) come directly from Fireworks Nexus responses.
  - **Estimated Reference (`65 tok/s`)**: Clearly labeled `ESTIMATED REFERENCE @ 65 tok/s` with formula `total_output_tokens / 65 + stages × 2.4s`, explicitly disclosed as a throughput calculation rather than a concurrent live benchmark.
  - **Per-Model KV Cache**: Only reports per-model cached input token percentages; never claims cross-model KV cache sharing.
- **Anti-Fake Local Sandbox Guard**: Editing any built-in case or clicking **Inject Live Bug** changes `sha256(sourceCode)`, automatically switching to `LOCAL SANDBOX MODE` so the browser genuinely executes assertions on your modified code rather than replaying stale traces.

---

## Limitations

- **Self-contained JS/TS only**: The browser sandbox intentionally blocks external `import`/`require()` packages and network access (`connect-src 'none'`).
- **Browser Web Worker memory cgroups**: Web browsers do not expose OS-level memory cgroups for Web Workers. Dense allocation bombs (`new Uint8Array(1e9)`, `new Array(1e8).fill(0)`, `.repeat(1e8)`) are caught statically by `acorn` pre-flight, and Cross-Site OOPIF isolation protects the host workbench tab.
- **Official Usage Savings API delay**: Fireworks `usageSavings:query` has batching latency and requires a BYOK key with account permissions; immediate per-run savings are estimated from SSE `usage` tokens and clearly labeled `Estimated from turn usage`.

---

## Local Development & Deployment

### Prerequisites
- Node.js `>= 22`

### Run Locally
```bash
npm install
npm run test       # Run full Vitest unit, security & 4-case end-to-end suite
npm run typecheck  # Strict TypeScript check across app, node & CF Functions
npm run build      # Production build (dist/)
npm run dev        # Start Vite dev server (http://localhost:5173)
```

### Deploy to Cloudflare Pages (`$0` Free Tier)
```bash
# Main workbench + /api/* Cloudflare Pages Functions
npx wrangler pages deploy dist --project-name red2green

# Optional Safari Cross-Site OOPIF Sandbox Host ($0 second Pages project)
npx wrangler pages deploy sandbox-host --project-name red2green-sandbox
```
Set `VITE_CROSS_SITE_SANDBOX_URL=https://red2green-sandbox.pages.dev` if deploying the optional cross-site sandbox host.

---

## AI Assistance & Third-Party Disclosure (Rules §4)

- **Fireworks Nexus (Open-Weight Only)**: All runtime verification, live trace captures, and Codex-connected build validation were executed exclusively through Fireworks Nexus (`model: "auto"`, open-weight models only — zero closed-weight provider keys attached, verified **`32` open-weight turns / `0` closed-weight turns** in `src/data/build-proof.json`; recorded served open-weight model across all verified runs: `deepseek-v4p1-flash-1017-ultrafast`).
- **Development Workflow Disclosure**: Core build verification and trace captures ran through Codex + Fireworks Nexus Auto (open-weight only). Pre-build specification research, independent adversarial red-team specification audits, and scaffolding assistance utilized AI coding/review assistants. All architecture decisions, security boundaries, unit/integration tests (`23/23` passing in Vitest), and live browser deployments were verified directly on real runs.
- **Third-Party Open-Source Libraries**:
  - `react`, `react-dom`, `vite`, `typescript`, `vitest` (UI & build toolchain)
  - `codemirror`, `@codemirror/lang-javascript`, `@codemirror/state`, `@codemirror/view`, `@lezer/highlight` (Code editor)
  - `sucrase` (TypeScript/ESM transpilation with `["typescript", "imports"]`)
  - `acorn` (JavaScript AST syntax, import, and static OOM inspection)
  - `diff` (Client-side standard Git Unified Diff computation)
  - `lucide-react` (Crisp geometric technical iconography)

---

## License

MIT © 2026 Boowen Chen
