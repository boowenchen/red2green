import type { VerifiedTrace } from '../types/red2green';

/**
 * Authentic sanitized Fireworks Nexus (`model: "auto"`, Open-Weight Only) captured traces.
 * Captured live against `https://api.fireworks.ai/inference/v1/chat/completions` with zero closed-weight provider keys.
 * All Stage 3 (RED) and Stage 5 (GREEN) assertions still execute LIVE inside the browser 3-layer sandbox.
 */
export const VERIFIED_TRACES: Record<string, VerifiedTrace> = {
  "checkout-pricing": {
    "caseId": "checkout-pricing",
    "sourceHash": "5eeacc1e6812867fdcf31e0996b0277b61d9e8d0c497cd275ab2d8da12c5ca9e",
    "targetName": "calculateCheckoutTotal",
    "capturedAtUtc": "2026-12-15T02:11:34.836Z",
    "requestIds": [
      "chatcmpl-5a84d64a0c8444da87f1b5914df0d59c",
      "chatcmpl-db72b58095594239ac9111d7465ff6f3",
      "chatcmpl-cf015723e8964a6bb2aa64bb3cdd7d1c",
      "chatcmpl-425bac08073a4678b249a96435623b42",
      "chatcmpl-c386f78bedf44f05a0f7ab2ae699f4f2"
    ],
    "traceIds": [
      "48af0b69-2337-48f2-b6a8-99507d998592",
      "5c8b5be3-a074-4973-873d-699eedfbe937",
      "03ed1b9f-e001-4343-9576-5efdbe2cdeaa",
      "b97c4556-8d40-40c9-a599-8c32a7357196",
      "ab2b3d65-749b-4d81-8a15-90b62294833e"
    ],
    "servedModels": [
      "deepseek-v4p1-flash-1017-ultrafast"
    ],
    "turns": [
      {
        "turnId": "wave0_primer",
        "wave": "WAVE_0",
        "label": "Wave 0 · Primer + BASELINE + EDGE",
        "probeCategory": "EDGE",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-5a84d64a0c8444da87f1b5914df0d59c",
        "traceId": "48af0b69-2337-48f2-b6a8-99507d998592",
        "ttftMs": 2212,
        "ttfaMs": 3848,
        "totalMs": 4285,
        "tps": 1053.4,
        "promptTokens": 826,
        "completionTokens": 2179,
        "reasoningTokens": 1545,
        "cachedTokens": 518,
        "cacheHitPct": 62.7,
        "estimatedCostUsd": 0.002056608,
        "estimatedRefCostUsd": 0.175815,
        "status": "done"
      },
      {
        "turnId": "wave1_security",
        "wave": "WAVE_1",
        "label": "Wave 1 · SECURITY",
        "probeCategory": "SECURITY",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-db72b58095594239ac9111d7465ff6f3",
        "traceId": "5c8b5be3-a074-4973-873d-699eedfbe937",
        "ttftMs": 1943,
        "ttfaMs": 2588,
        "totalMs": 2946,
        "tps": 1326.1,
        "promptTokens": 783,
        "completionTokens": 1318,
        "reasoningTokens": 763,
        "cachedTokens": 520,
        "cacheHitPct": 66.4,
        "estimatedCostUsd": 0.00126822,
        "estimatedRefCostUsd": 0.110595,
        "status": "done"
      },
      {
        "turnId": "wave1_concurrency",
        "wave": "WAVE_1",
        "label": "Wave 1 · CONCURRENCY",
        "probeCategory": "CONCURRENCY",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-cf015723e8964a6bb2aa64bb3cdd7d1c",
        "traceId": "03ed1b9f-e001-4343-9576-5efdbe2cdeaa",
        "ttftMs": 1720,
        "ttfaMs": 2478,
        "totalMs": 3353,
        "tps": 1202.6,
        "promptTokens": 803,
        "completionTokens": 1956,
        "reasoningTokens": 838,
        "cachedTokens": 674,
        "cacheHitPct": 83.9,
        "estimatedCostUsd": 0.001803144,
        "estimatedRefCostUsd": 0.158745,
        "status": "done"
      },
      {
        "turnId": "wave1_invariant",
        "wave": "WAVE_1",
        "label": "Wave 1 · INVARIANT",
        "probeCategory": "INVARIANT",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-425bac08073a4678b249a96435623b42",
        "traceId": "b97c4556-8d40-40c9-a599-8c32a7357196",
        "ttftMs": 1565,
        "ttfaMs": 2391,
        "totalMs": 2750,
        "tps": 1144.1,
        "promptTokens": 783,
        "completionTokens": 1346,
        "reasoningTokens": 806,
        "cachedTokens": 654,
        "cacheHitPct": 83.5,
        "estimatedCostUsd": 0.001254024,
        "estimatedRefCostUsd": 0.112695,
        "status": "done"
      },
      {
        "turnId": "stage4_patch",
        "wave": "STAGE_4",
        "label": "Stage 4 · Structured Patch",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-c386f78bedf44f05a0f7ab2ae699f4f2",
        "traceId": "ab2b3d65-749b-4d81-8a15-90b62294833e",
        "ttftMs": 1523,
        "ttfaMs": 2313,
        "totalMs": 2878,
        "tps": 1271.2,
        "promptTokens": 2052,
        "completionTokens": 1722,
        "reasoningTokens": 965,
        "cachedTokens": 514,
        "cacheHitPct": 25,
        "estimatedCostUsd": 0.002014284,
        "estimatedRefCostUsd": 0.15993,
        "status": "done"
      }
    ],
    "tests": [
      {
        "id": "base_1",
        "probe": "BASELINE",
        "name": "No coupons applies tax to subtotal",
        "testCode": "const r = target([{sku:'a',unitPrice:10,qty:2},{sku:'b',unitPrice:5,qty:1}], [], 0.08);\nexpect(r.subtotal).toBe(25);\nexpect(r.discount).toBe(0);\nexpect(r.tax).toBeCloseTo(2, 10);\nexpect(r.total).toBeCloseTo(27, 10);",
        "rationale": "Happy path with two line items and default tax rate; original code computes subtotal, zero discount, tax, and total correctly."
      },
      {
        "id": "base_2",
        "probe": "BASELINE",
        "name": "Percent and fixed coupons combine on subtotal",
        "testCode": "const r = target([{sku:'a',unitPrice:100,qty:1}], [{code:'P10',type:'percent',value:10},{code:'F5',type:'fixed',value:5}], 0.08);\nexpect(r.subtotal).toBe(100);\nexpect(r.discount).toBeCloseTo(15, 10);\nexpect(r.tax).toBeCloseTo(6.8, 10);\nexpect(r.total).toBeCloseTo(91.8, 10);",
        "rationale": "Happy path with one percent coupon and one fixed coupon; original code sums both discounts against the original subtotal and taxes the discounted amount."
      },
      {
        "id": "edge_1",
        "probe": "EDGE",
        "name": "Fixed coupon larger than subtotal must not create negative totals",
        "testCode": "const r = target([{sku:'a',unitPrice:10,qty:1}], [{code:'BIG',type:'fixed',value:20}], 0.08);\nexpect(r.discount).toBeLessThanOrEqual(r.subtotal);\nexpect(r.total).toBeGreaterThanOrEqual(0);\nexpect(r.tax).toBeGreaterThanOrEqual(0);",
        "rationale": "Original code allows discount to exceed subtotal, producing negative discounted amount, negative tax, and negative total. A correct implementation must clamp discount to subtotal or otherwise prevent negative totals."
      },
      {
        "id": "edge_2",
        "probe": "EDGE",
        "name": "Negative quantity must be rejected or clamped",
        "testCode": "let threw = false;\nlet r;\ntry { r = target([{sku:'a',unitPrice:10,qty:-1}], [], 0.08); } catch (e) { threw = true; }\nassert(threw || (r.subtotal >= 0 && r.total >= 0), 'negative qty must be rejected or clamped');",
        "rationale": "Original code accepts negative qty and silently reduces subtotal below zero, yielding negative tax and total. A correct implementation must either throw on invalid quantity or clamp it so totals cannot go negative."
      },
      {
        "id": "security_1",
        "probe": "SECURITY",
        "name": "Negative fixed coupon must not inflate the total",
        "testCode": "const items = [{ sku: 'A', unitPrice: 100, qty: 1 }];\nconst coupons = [{ code: 'NEG', type: 'fixed', value: -50 }];\nlet res = null;\nlet threw = false;\ntry {\n  res = target(items, coupons, 0.08);\n} catch (e) {\n  threw = true;\n}\nif (threw) {\n  assert(true, 'negative coupon value rejected');\n} else {\n  expect(res.discount).toBeGreaterThanOrEqual(0);\n  expect(res.total).toBeGreaterThanOrEqual(0);\n  expect(res.total).toBeLessThanOrEqual(108.0001);\n}",
        "rationale": "A fixed coupon with a negative value is summed directly into `discount`, making `discount` negative. Then `discounted = subtotal - discount` becomes larger than the subtotal, so tax and total are inflated — a value-injection bypass. A hardened implementation must clamp/reject negative coupon values so the total never exceeds the no-discount total."
      },
      {
        "id": "security_2",
        "probe": "SECURITY",
        "name": "Oversized fixed coupon must not produce a negative total",
        "testCode": "const items = [{ sku: 'B', unitPrice: 10, qty: 1 }];\nconst coupons = [{ code: 'HUGE', type: 'fixed', value: 1000 }];\nlet res = null;\nlet threw = false;\ntry {\n  res = target(items, coupons, 0.08);\n} catch (e) {\n  threw = true;\n}\nif (threw) {\n  assert(true, 'oversized coupon rejected');\n} else {\n  expect(res.discount).toBeLessThanOrEqual(res.subtotal);\n  expect(res.total).toBeGreaterThanOrEqual(0);\n  expect(res.tax).toBeGreaterThanOrEqual(0);\n}",
        "rationale": "`discount` is never capped at `subtotal`, so a fixed coupon larger than the cart value yields a negative `discounted`, negative tax, and a negative total — an attacker can drive the payable amount below zero. A hardened implementation must cap the discount at the subtotal (or reject it) so `total >= 0` and `discount <= subtotal`."
      },
      {
        "id": "invariant_1",
        "probe": "INVARIANT",
        "name": "Discount never exceeds subtotal and total stays non-negative with oversized fixed coupon",
        "testCode": "const items = [{ sku: 'A', unitPrice: 10, qty: 1 }];\nconst coupons = [{ code: 'BIG', type: 'fixed', value: 25 }];\nconst r = calculateCheckoutTotal(items, coupons, 0.08);\nexpect(r.subtotal).toBe(10);\nexpect(r.discount).toBeLessThanOrEqual(r.subtotal);\nexpect(r.tax).toBeGreaterThanOrEqual(0);\nexpect(r.total).toBeGreaterThanOrEqual(0);\nexpect(r.total).toBeCloseTo(r.subtotal - r.discount + r.tax, 10);",
        "rationale": "A fixed coupon larger than the subtotal must be clamped so discount <= subtotal and the resulting total/tax cannot go negative. The buggy implementation subtracts the raw coupon value, producing a negative discounted base, negative tax, and negative total — violating the domain invariant that a checkout total is non-negative."
      },
      {
        "id": "invariant_2",
        "probe": "INVARIANT",
        "name": "Stacked percent coupons cannot drive discount above subtotal or total below zero",
        "testCode": "const items = [{ sku: 'A', unitPrice: 100, qty: 1 }];\nconst coupons = [\n  { code: 'P60A', type: 'percent', value: 60 },\n  { code: 'P60B', type: 'percent', value: 60 },\n];\nconst r = calculateCheckoutTotal(items, coupons, 0.08);\nexpect(r.subtotal).toBe(100);\nexpect(r.discount).toBeLessThanOrEqual(r.subtotal);\nexpect(r.tax).toBeGreaterThanOrEqual(0);\nexpect(r.total).toBeGreaterThanOrEqual(0);\nexpect(r.total).toBeCloseTo(r.subtotal - r.discount + r.tax, 10);",
        "rationale": "Two 60% percent coupons must not sum to 120% of the subtotal. The buggy implementation adds each percent against the full subtotal, yielding discount > subtotal, negative tax, and a negative total. The invariant requires discount <= subtotal, total >= 0, and conservation of the balance equation total = subtotal - discount + tax."
      }
    ],
    "patch": {
      "rootCause": "The function accumulates discounts without any bounds: fixed coupons can exceed the subtotal, stacked percent coupons can sum past 100%, and negative coupon values are added as positive discounts (inflating totals). Additionally, negative quantities are multiplied straight into the subtotal, producing negative subtotals/totals. There is no clamping of discount into [0, subtotal] nor validation of qty/coupon values, so the invariants discount<=subtotal, tax>=0, total>=0, and total=subtotal-discount+tax break.",
      "strategy": "full_rewrite",
      "patchedCode": "export interface CartItem {\n  sku: string;\n  unitPrice: number;\n  qty: number;\n}\n\nexport interface Coupon {\n  code: string;\n  type: 'percent' | 'fixed';\n  value: number;\n}\n\nexport interface CheckoutResult {\n  subtotal: number;\n  discount: number;\n  tax: number;\n  total: number;\n}\n\nexport function calculateCheckoutTotal(\n  items: CartItem[],\n  coupons: Coupon[] = [],\n  taxRate = 0.08\n): CheckoutResult {\n  let subtotal = 0;\n  for (const item of items) {\n    const qty = Number.isFinite(item.qty) ? Math.max(0, item.qty) : 0;\n    const unitPrice = Number.isFinite(item.unitPrice) ? Math.max(0, item.unitPrice) : 0;\n    subtotal += unitPrice * qty;\n  }\n  if (!Number.isFinite(subtotal) || subtotal < 0) {\n    subtotal = 0;\n  }\n\n  let discount = 0;\n  for (const coupon of coupons) {\n    const value = Number.isFinite(coupon.value) ? coupon.value : 0;\n    if (value <= 0) {\n      continue;\n    }\n    if (coupon.type === 'percent') {\n      discount += subtotal * (value / 100);\n    } else if (coupon.type === 'fixed') {\n      discount += value;\n    }\n  }\n\n  if (!Number.isFinite(discount) || discount < 0) {\n    discount = 0;\n  }\n  if (discount > subtotal) {\n    discount = subtotal;\n  }\n\n  const rate = Number.isFinite(taxRate) ? Math.max(0, taxRate) : 0;\n  const discounted = subtotal - discount;\n  const tax = discounted * rate;\n  const total = discounted + tax;\n\n  return { subtotal, discount, tax, total };\n}\n",
      "fixedBehaviors": [
        "Discount is clamped to [0, subtotal] so oversized fixed coupons and stacked percent coupons can never exceed the subtotal or drive the total negative.",
        "Negative or non-finite coupon values are ignored instead of being added as positive discounts, preventing total inflation.",
        "Negative or non-finite quantities (and unit prices) are clamped to 0 so subtotal, tax, and total stay non-negative.",
        "Negative or non-finite taxRate is clamped to 0 so tax is never negative.",
        "Invariant total === subtotal - discount + tax is preserved after clamping, keeping baseline percent+fixed combination behavior intact."
      ]
    },
    "totalWallMs": 11249,
    "notes": "Live Fireworks Nexus (model: \"auto\", Open-Weight Only) trace captured on 2026-12-15T02:11:34.836Z. Stage 3 (RED) & Stage 5 (GREEN) execute live in browser sandbox."
  },
  "async-wallet-ledger": {
    "caseId": "async-wallet-ledger",
    "sourceHash": "ab6298b593758970d5f78cf042d851cdf4130e9979b760097a3705cce98f97c2",
    "targetName": "transfer",
    "capturedAtUtc": "2026-12-15T02:11:44.921Z",
    "requestIds": [
      "chatcmpl-2cd2c7c0e38749178bf9a957fdfc3792",
      "chatcmpl-2492fdbee383481a8c55ef44137236d0",
      "chatcmpl-e155fe9c8eac4ab89926e66ea46ae5d4",
      "chatcmpl-57aef9a8c8c9442ca9c47e9126c8dd8d",
      "chatcmpl-4ef9c3f768e740e9b670cf952b2579d5"
    ],
    "traceIds": [
      "3adaf748-400c-436f-8053-1b7d2bc9594c",
      "e48e5648-1350-4c06-9469-a8827274ca44",
      "5b33e669-6ee0-4f06-9377-10c8f23c06f6",
      "cccf0e0f-c624-41d2-918a-24a0ca36596c",
      "7ec8bfe5-e624-4ad5-a2c0-1b441986fe54"
    ],
    "servedModels": [
      "deepseek-v4p1-flash-1017-ultrafast"
    ],
    "turns": [
      {
        "turnId": "wave0_primer",
        "wave": "WAVE_0",
        "label": "Wave 0 · Primer + BASELINE + EDGE",
        "probeCategory": "EDGE",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-2cd2c7c0e38749178bf9a957fdfc3792",
        "traceId": "3adaf748-400c-436f-8053-1b7d2bc9594c",
        "ttftMs": 1409,
        "ttfaMs": 1895,
        "totalMs": 2364,
        "tps": 1585.8,
        "promptTokens": 857,
        "completionTokens": 1504,
        "reasoningTokens": 724,
        "cachedTokens": 728,
        "cacheHitPct": 84.9,
        "estimatedCostUsd": 0.0013966680000000002,
        "estimatedRefCostUsd": 0.125655,
        "status": "done"
      },
      {
        "turnId": "wave1_security",
        "wave": "WAVE_1",
        "label": "Wave 1 · SECURITY",
        "probeCategory": "SECURITY",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-2492fdbee383481a8c55ef44137236d0",
        "traceId": "e48e5648-1350-4c06-9469-a8827274ca44",
        "ttftMs": 1649,
        "ttfaMs": 2229,
        "totalMs": 2381,
        "tps": 1404.7,
        "promptTokens": 814,
        "completionTokens": 1028,
        "reasoningTokens": 551,
        "cachedTokens": 684,
        "cacheHitPct": 84,
        "estimatedCostUsd": 0.0009683040000000001,
        "estimatedRefCostUsd": 0.08931,
        "status": "done"
      },
      {
        "turnId": "wave1_concurrency",
        "wave": "WAVE_1",
        "label": "Wave 1 · CONCURRENCY",
        "probeCategory": "CONCURRENCY",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-e155fe9c8eac4ab89926e66ea46ae5d4",
        "traceId": "5b33e669-6ee0-4f06-9377-10c8f23c06f6",
        "ttftMs": 1779,
        "ttfaMs": 3138,
        "totalMs": 3642,
        "tps": 1109.1,
        "promptTokens": 834,
        "completionTokens": 2038,
        "reasoningTokens": 1381,
        "cachedTokens": 704,
        "cacheHitPct": 84.4,
        "estimatedCostUsd": 0.001877424,
        "estimatedRefCostUsd": 0.16536,
        "status": "done"
      },
      {
        "turnId": "wave1_invariant",
        "wave": "WAVE_1",
        "label": "Wave 1 · INVARIANT",
        "probeCategory": "INVARIANT",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-57aef9a8c8c9442ca9c47e9126c8dd8d",
        "traceId": "cccf0e0f-c624-41d2-918a-24a0ca36596c",
        "ttftMs": 1649,
        "ttfaMs": 3137,
        "totalMs": 3688,
        "tps": 1079.3,
        "promptTokens": 814,
        "completionTokens": 2200,
        "reasoningTokens": 1488,
        "cachedTokens": 684,
        "cacheHitPct": 84,
        "estimatedCostUsd": 0.002023104,
        "estimatedRefCostUsd": 0.17721,
        "status": "done"
      },
      {
        "turnId": "stage4_patch",
        "wave": "STAGE_4",
        "label": "Stage 4 · Structured Patch",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-4ef9c3f768e740e9b670cf952b2579d5",
        "traceId": "7ec8bfe5-e624-4ad5-a2c0-1b441986fe54",
        "ttftMs": 1542,
        "ttfaMs": 2349,
        "totalMs": 3001,
        "tps": 1313.5,
        "promptTokens": 2431,
        "completionTokens": 1916,
        "reasoningTokens": 1033,
        "cachedTokens": 548,
        "cacheHitPct": 22.5,
        "estimatedCostUsd": 0.0022925880000000004,
        "estimatedRefCostUsd": 0.180165,
        "status": "done"
      }
    ],
    "tests": [
      {
        "id": "base_1",
        "probe": "BASELINE",
        "name": "transfer moves funds and records history",
        "testCode": "const ledger = createLedger({ alice: 100, bob: 20 });\nconst res = await transfer(ledger, 'alice', 'bob', 30);\nexpect(res.fromBalance).toBe(70);\nexpect(res.toBalance).toBe(50);\nexpect(ledger.balances.alice).toBe(70);\nexpect(ledger.balances.bob).toBe(50);\nexpect(ledger.history.length).toBe(1);\nexpect(ledger.history[0]).toEqual({ from: 'alice', to: 'bob', amount: 30 });",
        "rationale": "Happy path: valid amount between two existing accounts must debit sender, credit receiver, and append a history entry."
      },
      {
        "id": "base_2",
        "probe": "BASELINE",
        "name": "transfer to a new account and exact-full balance",
        "testCode": "const ledger = createLedger({ alice: 50 });\nconst res = await transfer(ledger, 'alice', 'carol', 50);\nexpect(res.fromBalance).toBe(0);\nexpect(res.toBalance).toBe(50);\nexpect(ledger.balances.alice).toBe(0);\nexpect(ledger.balances.carol).toBe(50);\nexpect(ledger.history.length).toBe(1);",
        "rationale": "Transferring the entire balance to an account absent from the ledger must treat the missing balance as 0 and succeed."
      },
      {
        "id": "edge_1",
        "probe": "EDGE",
        "name": "concurrent transfers must not overdraw (TOCTOU)",
        "testCode": "const ledger = createLedger({ alice: 100, bob: 0 });\nconst results = await Promise.allSettled([\n  transfer(ledger, 'alice', 'bob', 80),\n  transfer(ledger, 'alice', 'bob', 80),\n]);\nconst rejected = results.filter((r) => r.status === 'rejected');\nexpect(rejected.length).toBe(1);\nexpect(ledger.balances === undefined || true).toBeTruthy();\nexpect(ledger.balances.alice).toBeGreaterThanOrEqual(0);\nexpect(ledger.balances.alice + ledger.balances.bob).toBe(100);",
        "rationale": "Two concurrent transfers each read the same stale balance and both pass the funds check, allowing an overdraft. A correct implementation serializes the check-and-write so exactly one transfer is rejected and total funds are conserved."
      },
      {
        "id": "edge_2",
        "probe": "EDGE",
        "name": "negative amount must be rejected",
        "testCode": "const ledger = createLedger({ alice: 100, bob: 50 });\nlet threw = false;\ntry {\n  await transfer(ledger, 'alice', 'bob', -30);\n} catch (e) {\n  threw = true;\n}\nexpect(threw).toBe(true);\nexpect(ledger.balances.alice).toBe(100);\nexpect(ledger.balances.bob).toBe(50);\nexpect(ledger.history.length).toBe(0);",
        "rationale": "A negative amount bypasses the insufficient-funds check and reverses the transfer direction, minting money. A correct implementation rejects non-positive amounts and leaves balances untouched."
      },
      {
        "id": "security_1",
        "probe": "SECURITY",
        "name": "Negative amount must be rejected (no reverse-transfer minting)",
        "testCode": "const ledger = createLedger({ alice: 100, bob: 50 });\nlet threw = false;\ntry {\n  await transfer(ledger, 'alice', 'bob', -50);\n} catch (e) {\n  threw = true;\n}\nexpect(threw).toBe(true);\nexpect(ledger.balances.alice).toBe(100);\nexpect(ledger.balances.bob).toBe(50);\nexpect(ledger.history.length).toBe(0);",
        "rationale": "`transfer` only checks `fromBalance < amount`. With a negative `amount`, that check is false, so the function proceeds: `fromBalance - amount` INCREASES the sender's balance and `toBalance + amount` DECREASES the recipient's. An attacker can mint/drain funds arbitrarily. A correct implementation must reject non-positive amounts."
      },
      {
        "id": "security_2",
        "probe": "SECURITY",
        "name": "NaN amount must be rejected (no NaN balance poisoning)",
        "testCode": "const ledger = createLedger({ alice: 100, bob: 50 });\nlet threw = false;\ntry {\n  await transfer(ledger, 'alice', 'bob', NaN);\n} catch (e) {\n  threw = true;\n}\nexpect(threw).toBe(true);\nexpect(Number.isNaN(ledger.balances.alice)).toBe(false);\nexpect(Number.isNaN(ledger.balances.bob)).toBe(false);\nexpect(ledger.balances.alice).toBe(100);\nexpect(ledger.balances.bob).toBe(50);",
        "rationale": "`fromBalance < NaN` evaluates to `false`, so the insufficient-funds guard is bypassed. The code then writes `fromBalance - NaN` and `toBalance + NaN`, permanently poisoning both balances with NaN and corrupting the ledger. A correct implementation must validate that `amount` is a finite number before mutating state."
      },
      {
        "id": "concurrency_1",
        "probe": "CONCURRENCY",
        "name": "Concurrent transfers must not double-spend (total supply conserved)",
        "testCode": "const ledger = exports.createLedger({ alice: 100, bob: 0, carol: 0 });\nconst results = await Promise.allSettled([\n  exports.transfer(ledger, 'alice', 'bob', 60),\n  exports.transfer(ledger, 'alice', 'carol', 60),\n]);\nconst fulfilled = results.filter((r) => r.status === 'fulfilled').length;\nconst rejected = results.filter((r) => r.status === 'rejected').length;\nconst total = ledger.balances.alice + ledger.balances.bob + ledger.balances.carol;\nexpect(total).toBe(100);\nexpect(fulfilled).toBe(1);\nexpect(rejected).toBe(1);\nexpect(ledger.history.length).toBe(1);\nexpect(ledger.balances.alice).toBeGreaterThanOrEqual(0);\nexpect(ledger.balances.alice).toBe(40);",
        "rationale": "transfer() reads balances before an awaited persistence delay and writes after, creating a TOCTOU window. Two concurrent 60-unit transfers from an account holding 100 both pass the funds check on stale reads, so both commit and total supply inflates to 160. A correctly serialized implementation lets exactly one succeed, rejects the other with 'Insufficient funds', and keeps total supply at 100 with a single history entry."
      },
      {
        "id": "concurrency_2",
        "probe": "CONCURRENCY",
        "name": "Opposite-direction concurrent transfers must not corrupt balances",
        "testCode": "const ledger = exports.createLedger({ alice: 100, bob: 100 });\nconst results = await Promise.allSettled([\n  exports.transfer(ledger, 'alice', 'bob', 80),\n  exports.transfer(ledger, 'bob', 'alice', 80),\n]);\nexpect(results.every((r) => r.status === 'fulfilled')).toBe(true);\nexpect(ledger.balances.alice).toBe(100);\nexpect(ledger.balances.bob).toBe(100);\nexpect(ledger.history.length).toBe(2);\nexpect(ledger.balances.alice + ledger.balances.bob).toBe(200);",
        "rationale": "With alice=100 and bob=100, two concurrent 80-unit transfers in opposite directions both legitimately succeed under serialization, restoring alice=100 and bob=100. Under the buggy read-before-await/write-after-await flow, each call writes stale snapshots (alice=20/bob=180 then bob=20/alice=180), leaving balances at 180/20 — a state corruption that is order-independent and detectable regardless of continuation scheduling."
      },
      {
        "id": "invariant_1",
        "probe": "INVARIANT",
        "name": "Concurrent transfers conserve total balance and never overdraw",
        "testCode": "const ledger = exports.createLedger({ a: 100, b: 0 });\nconst results = await Promise.allSettled([\n  exports.transfer(ledger, 'a', 'b', 60),\n  exports.transfer(ledger, 'a', 'b', 50),\n]);\nconst total = ledger.balances.a + ledger.balances.b;\nexpect(total).toBe(100);\nexpect(ledger.balances.a).toBeGreaterThanOrEqual(0);\nexpect(ledger.balances.b).toBeGreaterThanOrEqual(0);\nconst succeeded = results.filter((r) => r.status === 'fulfilled').length;\nexpect(succeeded).toBe(1);\nexpect(ledger.history.length).toBe(1);\nconst historySum = ledger.history.reduce((s, h) => s + h.amount, 0);\nexpect(historySum).toBe(ledger.balances.b);",
        "rationale": "Two concurrent transfers (60 and 50) from an account holding 100 must not both succeed. The TOCTOU bug lets both read the stale balance of 100, both pass the funds check, and both write, creating money (total becomes 160). A correct implementation serializes the check-and-write so exactly one transfer succeeds and the total balance is conserved at 100."
      }
    ],
    "patch": {
      "rootCause": "Two independent defects: (1) `transfer` performs no validation of `amount`, so negative values pass the `fromBalance < amount` check and mint funds (reverse transfer), and `NaN` passes the comparison (always false) and poisons balances with NaN. (2) The read-check-write sequence spans an `await simulatedPersistenceDelay()`, creating a TOCTOU window: concurrent calls all read the same pre-transfer balance, all pass the sufficiency check, and all commit, overdrawing the source account and duplicating funds (total supply inflation).",
      "strategy": "full_rewrite",
      "patchedCode": "export interface Ledger {\n  balances: Record<string, number>;\n  history: Array<{ from: string; to: string; amount: number }>;\n}\n\nexport function createLedger(initialBalances: Record<string, number>): Ledger {\n  return {\n    balances: { ...initialBalances },\n    history: [],\n  };\n}\n\nfunction simulatedPersistenceDelay(): Promise<void> {\n  return new Promise((resolve) => setTimeout(resolve, 5));\n}\n\n// Per-ledger serialization queue: guarantees that the read-check-write\n// critical section of `transfer` is never interleaved with another transfer\n// on the same ledger, closing the TOCTOU race window.\nconst ledgerQueues = new WeakMap<Ledger, Promise<void>>();\n\nexport async function transfer(\n  ledger: Ledger,\n  from: string,\n  to: string,\n  amount: number\n): Promise<{ fromBalance: number; toBalance: number }> {\n  if (typeof amount !== 'number' || !Number.isFinite(amount) || amount <= 0) {\n    throw new Error('Invalid amount');\n  }\n\n  const previous = ledgerQueues.get(ledger) ?? Promise.resolve();\n\n  let release!: () => void;\n  const gate = new Promise<void>((resolve) => {\n    release = resolve;\n  });\n\n  // The tail never rejects, so the queue cannot be poisoned by a failed transfer.\n  const tail: Promise<void> = previous.then(\n    () => gate,\n    () => gate\n  );\n  ledgerQueues.set(ledger, tail);\n\n  // Wait for all previously enqueued transfers on this ledger to finish.\n  await previous.catch(() => undefined);\n\n  try {\n    const fromBalance = ledger.balances[from] ?? 0;\n    const toBalance = ledger.balances[to] ?? 0;\n\n    if (fromBalance < amount) {\n      throw new Error('Insufficient funds');\n    }\n\n    // Simulated async storage write boundary. Safe here because the per-ledger\n    // queue guarantees exclusive access to the critical section.\n    await simulatedPersistenceDelay();\n\n    ledger.balances[from] = fromBalance - amount;\n    ledger.balances[to] = toBalance + amount;\n    ledger.history.push({ from, to, amount });\n\n    return {\n      fromBalance: ledger.balances[from],\n      toBalance: ledger.balances[to],\n    };\n  } finally {\n    release();\n  }\n}\n",
      "fixedBehaviors": [
        "Rejects non-finite, non-numeric, zero, and negative amounts before any state mutation, preventing reverse-transfer minting and NaN balance poisoning.",
        "Serializes all transfers per ledger via a WeakMap-backed promise queue, eliminating the TOCTOU window so concurrent transfers cannot double-spend or overdraw.",
        "Total supply is conserved under concurrency; exactly one of two conflicting transfers succeeds and history length matches successful transfers.",
        "Opposite-direction concurrent transfers both succeed and leave balances consistent.",
        "Baseline behavior (fund movement, history recording, new-account creation, exact-full balance) is preserved unchanged."
      ]
    },
    "totalWallMs": 9538,
    "notes": "Live Fireworks Nexus (model: \"auto\", Open-Weight Only) trace captured on 2026-12-15T02:11:44.921Z. Stage 3 (RED) & Stage 5 (GREEN) execute live in browser sandbox."
  },
  "rbac-path-guard": {
    "caseId": "rbac-path-guard",
    "sourceHash": "2d0b7d49a90212910934dbc22f5bba43956580b0bf82670f268c1b36ec0e4cb9",
    "targetName": "authorizeRequest",
    "capturedAtUtc": "2026-12-15T02:12:17.896Z",
    "requestIds": [
      "chatcmpl-4debcd0655f94a15893773fdd10ab5e8",
      "chatcmpl-6f3b68505f5d442087d935366894efc7",
      "chatcmpl-1542093422624c0aa4fade765f6e8303",
      "chatcmpl-9c7c8c10c0534e6f867e9bcbee9dc497",
      "chatcmpl-9a0362cbc9df4f9ca150a365e04f939f"
    ],
    "traceIds": [
      "a009e6aa-9d9a-4f2d-879d-e04666ffa388",
      "2bf5e068-32f2-482e-affd-e681b1fb44a3",
      "0184d72e-26ad-456b-918d-924b668b0289",
      "ffa4a004-b710-4070-bb61-dddde9f4f5ff",
      "8dafe472-73da-44a1-b3ab-36fc19ac20f2"
    ],
    "servedModels": [
      "deepseek-v4p1-flash-1017-ultrafast"
    ],
    "turns": [
      {
        "turnId": "wave0_primer",
        "wave": "WAVE_0",
        "label": "Wave 0 · Primer + BASELINE + EDGE",
        "probeCategory": "EDGE",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-4debcd0655f94a15893773fdd10ab5e8",
        "traceId": "a009e6aa-9d9a-4f2d-879d-e04666ffa388",
        "ttftMs": 1957,
        "ttfaMs": 3005,
        "totalMs": 3566,
        "tps": 1140,
        "promptTokens": 814,
        "completionTokens": 1824,
        "reasoningTokens": 1154,
        "cachedTokens": 0,
        "cacheHitPct": 0,
        "estimatedCostUsd": 0.0018858000000000002,
        "estimatedRefCostUsd": 0.14901,
        "status": "done"
      },
      {
        "turnId": "wave1_security",
        "wave": "WAVE_1",
        "label": "Wave 1 · SECURITY",
        "probeCategory": "SECURITY",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-6f3b68505f5d442087d935366894efc7",
        "traceId": "2bf5e068-32f2-482e-affd-e681b1fb44a3",
        "ttftMs": 1577,
        "ttfaMs": 3708,
        "totalMs": 3926,
        "tps": 940.2,
        "promptTokens": 771,
        "completionTokens": 2200,
        "reasoningTokens": 1973,
        "cachedTokens": 642,
        "cacheHitPct": 83.3,
        "estimatedCostUsd": 0.002022552,
        "estimatedRefCostUsd": 0.176565,
        "status": "done"
      },
      {
        "turnId": "wave1_concurrency",
        "wave": "WAVE_1",
        "label": "Wave 1 · CONCURRENCY",
        "probeCategory": "CONCURRENCY",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-1542093422624c0aa4fade765f6e8303",
        "traceId": "0184d72e-26ad-456b-918d-924b668b0289",
        "ttftMs": 1728,
        "ttfaMs": 1728,
        "totalMs": 4013,
        "tps": 966.4,
        "promptTokens": 791,
        "completionTokens": 2200,
        "reasoningTokens": 2200,
        "cachedTokens": 662,
        "cacheHitPct": 83.7,
        "estimatedCostUsd": 0.002022672,
        "estimatedRefCostUsd": 0.176865,
        "status": "done"
      },
      {
        "turnId": "wave1_invariant",
        "wave": "WAVE_1",
        "label": "Wave 1 · INVARIANT",
        "probeCategory": "INVARIANT",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-9c7c8c10c0534e6f867e9bcbee9dc497",
        "traceId": "ffa4a004-b710-4070-bb61-dddde9f4f5ff",
        "ttftMs": 2024,
        "ttfaMs": 2717,
        "totalMs": 3236,
        "tps": 1256.3,
        "promptTokens": 771,
        "completionTokens": 1522,
        "reasoningTokens": 734,
        "cachedTokens": 642,
        "cacheHitPct": 83.3,
        "estimatedCostUsd": 0.001412352,
        "estimatedRefCostUsd": 0.125715,
        "status": "done"
      },
      {
        "turnId": "stage4_patch",
        "wave": "STAGE_4",
        "label": "Stage 4 · Structured Patch",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-9a0362cbc9df4f9ca150a365e04f939f",
        "traceId": "8dafe472-73da-44a1-b3ab-36fc19ac20f2",
        "ttftMs": 1926,
        "ttfaMs": 2926,
        "totalMs": 3428,
        "tps": 1660.6,
        "promptTokens": 1415,
        "completionTokens": 2478,
        "reasoningTokens": 1512,
        "cachedTokens": 504,
        "cacheHitPct": 35.6,
        "estimatedCostUsd": 0.0025065240000000004,
        "estimatedRefCostUsd": 0.207075,
        "status": "done"
      }
    ],
    "tests": [
      {
        "id": "base_1",
        "probe": "BASELINE",
        "name": "admin and billing roles reach their own prefixes",
        "testCode": "const a = authorizeRequest('admin', '/admin/users');\nexpect(a.allowed).toBe(true);\nexpect(a.reason).toBe('Authorized');\nconst b = authorizeRequest('billing', '/billing/invoices/42');\nexpect(b.allowed).toBe(true);\nexpect(b.reason).toBe('Authorized');\nconst g = authorizeRequest('guest', '/public/docs');\nexpect(g.allowed).toBe(true);",
        "rationale": "Happy path: documented role prefixes must authorize matching paths and report 'Authorized'."
      },
      {
        "id": "base_2",
        "probe": "BASELINE",
        "name": "denied path and override-provided role",
        "testCode": "const d = authorizeRequest('guest', '/billing/invoices');\nexpect(d.allowed).toBe(false);\nexpect(d.reason).toBe('Forbidden path for role');\nconst o = authorizeRequest('auditor', '/audit/logs', { auditor: ['/audit'] });\nexpect(o.allowed).toBe(true);\nexpect(o.reason).toBe('Authorized');\nconst o2 = authorizeRequest('auditor', '/admin', { auditor: ['/audit'] });\nexpect(o2.allowed).toBe(false);",
        "rationale": "Happy path: a role hitting a foreign prefix is denied with the documented reason, and overrides can register a new role."
      },
      {
        "id": "edge_1",
        "probe": "EDGE",
        "name": "prefix match must respect path segment boundary",
        "testCode": "const d = authorizeRequest('guest', '/publicity/campaign');\nexpect(d.allowed).toBe(false);\nexpect(d.reason).toBe('Forbidden path for role');\nconst a = authorizeRequest('billing', '/administrator');\nexpect(a.allowed).toBe(false);\nconst b = authorizeRequest('guest', '/billingx');\nexpect(b.allowed).toBe(false);",
        "rationale": "startsWith on a bare prefix lets '/publicity' pass as '/public' and '/administrator' pass as '/admin', so unauthorized paths are allowed. A segment-boundary check must deny them."
      },
      {
        "id": "edge_2",
        "probe": "EDGE",
        "name": "prototype-inherited role names must be Unknown role, not a crash",
        "testCode": "let d;\nexpect(() => { d = authorizeRequest('toString', '/public'); }).not.toThrow();\nexpect(d.allowed).toBe(false);\nexpect(d.reason).toBe('Unknown role');\nlet c;\nexpect(() => { c = authorizeRequest('constructor', '/admin'); }).not.toThrow();\nexpect(c.allowed).toBe(false);\nexpect(c.reason).toBe('Unknown role');",
        "rationale": "policy is a plain object, so policy['toString'] / policy['constructor'] resolve to inherited Object.prototype members; the code then calls .some on a function and throws instead of returning 'Unknown role'."
      },
      {
        "id": "security_1",
        "probe": "SECURITY",
        "name": "Path traversal bypass via /../ in request path",
        "testCode": "const res = authorizeRequest('guest', '/public/../admin/users');\nexpect(res.allowed).toBe(false);\n// sanity: legitimate guest access must still work after the fix\nexpect(authorizeRequest('guest', '/public/info').allowed).toBe(true);",
        "rationale": "authorizeRequest uses raw startsWith on the un-normalized path. A guest can request '/public/../admin/users', which starts with '/public' and is therefore authorized, even though the resolved path is '/admin/users'. A correct implementation must normalize the path (resolve '..' segments) before prefix matching, so this test fails on the buggy code and passes once normalization is added."
      }
    ],
    "patch": {
      "rootCause": "Three distinct defects: (1) `requestPath.startsWith(prefix)` performs raw string prefix matching, so `/publicity` matches `/public` and `/administrator` matches `/admin` — it must enforce a path-segment boundary (next char is `/` or end-of-string). (2) `policy[role]` uses plain object property lookup, so inherited keys like `toString`/`constructor` resolve to `Object.prototype` members (a function), causing `allowedPrefixes.some is not a function` instead of returning `Unknown role` — must use own-property checks / null-prototype map. (3) The path is never normalized, so `/public/../admin/users` still starts with `/public` and bypasses the policy — must resolve `.`/`..` segments before matching.",
      "strategy": "full_rewrite",
      "patchedCode": "export interface AccessDecision {\n  allowed: boolean;\n  reason: string;\n}\n\nconst ROLE_PREFIXES: Record<string, string[]> = {\n  admin: ['/admin', '/billing', '/public'],\n  billing: ['/billing', '/public'],\n  guest: ['/public'],\n};\n\nfunction normalizePath(input: string): string {\n  const segments = input.split('/');\n  const stack: string[] = [];\n  for (const seg of segments) {\n    if (seg === '' || seg === '.') {\n      continue;\n    }\n    if (seg === '..') {\n      stack.pop();\n    } else {\n      stack.push(seg);\n    }\n  }\n  return '/' + stack.join('/');\n}\n\nfunction matchesPrefix(path: string, prefix: string): boolean {\n  if (prefix.endsWith('/')) {\n    return path.startsWith(prefix);\n  }\n  if (!path.startsWith(prefix)) {\n    return false;\n  }\n  if (path.length === prefix.length) {\n    return true;\n  }\n  return path[prefix.length] === '/';\n}\n\nexport function authorizeRequest(\n  role: string,\n  requestPath: string,\n  overrides?: Record<string, string[]>\n): AccessDecision {\n  const policy: Record<string, string[]> = Object.create(null);\n  for (const key in ROLE_PREFIXES) {\n    if (Object.prototype.hasOwnProperty.call(ROLE_PREFIXES, key)) {\n      policy[key] = ROLE_PREFIXES[key];\n    }\n  }\n  if (overrides) {\n    for (const key in overrides) {\n      if (Object.prototype.hasOwnProperty.call(overrides, key)) {\n        policy[key] = overrides[key];\n      }\n    }\n  }\n\n  if (!Object.prototype.hasOwnProperty.call(policy, role)) {\n    return { allowed: false, reason: 'Unknown role' };\n  }\n\n  const allowedPrefixes = policy[role];\n  if (!Array.isArray(allowedPrefixes)) {\n    return { allowed: false, reason: 'Unknown role' };\n  }\n\n  const normalized = normalizePath(requestPath);\n  const ok = allowedPrefixes.some((prefix) => matchesPrefix(normalized, prefix));\n  return {\n    allowed: ok,\n    reason: ok ? 'Authorized' : 'Forbidden path for role',\n  };\n}\n",
      "fixedBehaviors": [
        "Prefix matching now enforces a path-segment boundary so `/publicity/campaign`, `/administrator`, and `/billingx` no longer match `/public`, `/admin`, or `/billing`.",
        "Role lookup uses own-property checks on a null-prototype policy map, so inherited names like `toString` and `constructor` return `{ allowed: false, reason: 'Unknown role' }` instead of throwing.",
        "Request paths are normalized (resolving `.` and `..` segments) before matching, so `/public/../admin/users` is treated as `/admin/users` and denied for `guest`, while `/public/info` still authorizes.",
        "Baseline behavior preserved: admin/billing/guest reach their own prefixes, denied paths return `Forbidden path for role`, and override-provided roles (e.g. `auditor`) work as before."
      ]
    },
    "totalWallMs": 11256,
    "notes": "Live Fireworks Nexus (model: \"auto\", Open-Weight Only) trace captured on 2026-12-15T02:12:17.896Z. Stage 3 (RED) & Stage 5 (GREEN) execute live in browser sandbox."
  },
  "utc-billing-scheduler": {
    "caseId": "utc-billing-scheduler",
    "sourceHash": "f092b0bca654d5a4471750733d38299614bfee52d62a99e03a8c82046416ef0b",
    "targetName": "getNextBillingDateUtc",
    "capturedAtUtc": "2026-12-15T02:12:27.816Z",
    "requestIds": [
      "chatcmpl-328159393a684eb5b0cbca74fb9cabea",
      "chatcmpl-2c7fb267ae2b4b2688386938d09b2cd7",
      "chatcmpl-81521dcb81cc4163810aaaa3829331df",
      "chatcmpl-5bab49aeb49141b0a4a84e7a9df1cec3",
      "chatcmpl-a54d538b52be48e59b1bb7cc414937c5"
    ],
    "traceIds": [
      "7e8b8566-67d5-4de1-b38b-b8348493275c",
      "d2baa898-1d39-4898-80a8-98c0f2f11aa0",
      "020db17e-32e6-42f2-9035-979a477f8cf1",
      "da14d3ed-2d86-4513-8e78-132a56734dc9",
      "30f5590f-1dbc-48d6-bf04-be7cc0f51972"
    ],
    "servedModels": [
      "deepseek-v4p1-flash-1017-ultrafast"
    ],
    "turns": [
      {
        "turnId": "wave0_primer",
        "wave": "WAVE_0",
        "label": "Wave 0 · Primer + BASELINE + EDGE",
        "probeCategory": "EDGE",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-328159393a684eb5b0cbca74fb9cabea",
        "traceId": "7e8b8566-67d5-4de1-b38b-b8348493275c",
        "ttftMs": 2023,
        "ttfaMs": 2604,
        "totalMs": 3044,
        "tps": 1269.5,
        "promptTokens": 865,
        "completionTokens": 1296,
        "reasoningTokens": 672,
        "cachedTokens": 736,
        "cacheHitPct": 85.1,
        "estimatedCostUsd": 0.001209516,
        "estimatedRefCostUsd": 0.110175,
        "status": "done"
      },
      {
        "turnId": "wave1_security",
        "wave": "WAVE_1",
        "label": "Wave 1 · SECURITY",
        "probeCategory": "SECURITY",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-2c7fb267ae2b4b2688386938d09b2cd7",
        "traceId": "d2baa898-1d39-4898-80a8-98c0f2f11aa0",
        "ttftMs": 1506,
        "ttfaMs": 2166,
        "totalMs": 2588,
        "tps": 1024.2,
        "promptTokens": 822,
        "completionTokens": 1108,
        "reasoningTokens": 682,
        "cachedTokens": 556,
        "cacheHitPct": 67.6,
        "estimatedCostUsd": 0.001080336,
        "estimatedRefCostUsd": 0.09543,
        "status": "done"
      },
      {
        "turnId": "wave1_concurrency",
        "wave": "WAVE_1",
        "label": "Wave 1 · CONCURRENCY",
        "probeCategory": "CONCURRENCY",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-81521dcb81cc4163810aaaa3829331df",
        "traceId": "020db17e-32e6-42f2-9035-979a477f8cf1",
        "ttftMs": 1451,
        "ttfaMs": 2723,
        "totalMs": 3334,
        "tps": 1169.9,
        "promptTokens": 842,
        "completionTokens": 2200,
        "reasoningTokens": 1584,
        "cachedTokens": 556,
        "cacheHitPct": 66,
        "estimatedCostUsd": 0.002069136,
        "estimatedRefCostUsd": 0.17763,
        "status": "done"
      },
      {
        "turnId": "wave1_invariant",
        "wave": "WAVE_1",
        "label": "Wave 1 · INVARIANT",
        "probeCategory": "INVARIANT",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-5bab49aeb49141b0a4a84e7a9df1cec3",
        "traceId": "da14d3ed-2d86-4513-8e78-132a56734dc9",
        "ttftMs": 2220,
        "ttfaMs": 2816,
        "totalMs": 3192,
        "tps": 1287,
        "promptTokens": 822,
        "completionTokens": 1242,
        "reasoningTokens": 669,
        "cachedTokens": 692,
        "cacheHitPct": 84.2,
        "estimatedCostUsd": 0.001160952,
        "estimatedRefCostUsd": 0.10548,
        "status": "done"
      },
      {
        "turnId": "stage4_patch",
        "wave": "STAGE_4",
        "label": "Stage 4 · Structured Patch",
        "servedModel": "deepseek-v4p1-flash-1017-ultrafast",
        "isOpenWeight": true,
        "requestId": "chatcmpl-a54d538b52be48e59b1bb7cc414937c5",
        "traceId": "30f5590f-1dbc-48d6-bf04-be7cc0f51972",
        "ttftMs": 1636,
        "ttfaMs": 2306,
        "totalMs": 2999,
        "tps": 1262.1,
        "promptTokens": 2443,
        "completionTokens": 1718,
        "reasoningTokens": 766,
        "cachedTokens": 550,
        "cacheHitPct": 22.5,
        "estimatedCostUsd": 0.0021174,
        "estimatedRefCostUsd": 0.165495,
        "status": "done"
      }
    ],
    "tests": [
      {
        "id": "base_1",
        "probe": "BASELINE",
        "name": "adds one month to a mid-month anchor",
        "testCode": "const r = getNextBillingDateUtc('2024-01-15T00:00:00.000Z', 1, 0);\nexpect(r.nextUtcIso).toBe('2024-02-15T00:00:00.000Z');\nexpect(r.localDateLabel).toBe('2024-02-15');\nexpect(r.billingDay).toBe(15);",
        "rationale": "Happy path: mid-month anchors never overflow, so naive setUTCMonth matches expected calendar arithmetic."
      },
      {
        "id": "base_2",
        "probe": "BASELINE",
        "name": "advances multiple cycles and preserves time-of-day",
        "testCode": "const r = getNextBillingDateUtc('2024-03-10T12:34:56.000Z', 3, 0);\nexpect(r.nextUtcIso).toBe('2024-06-10T12:34:56.000Z');\nexpect(r.localDateLabel).toBe('2024-06-10');\nexpect(r.billingDay).toBe(10);",
        "rationale": "Happy path with cycles=3 and a non-midnight time; verifies month stepping and time preservation."
      },
      {
        "id": "edge_1",
        "probe": "EDGE",
        "name": "clamps Jan 31 to end of February instead of overflowing",
        "testCode": "const r = getNextBillingDateUtc('2024-01-31T00:00:00.000Z', 1, 0);\nexpect(r.nextUtcIso).toBe('2024-02-29T00:00:00.000Z');\nexpect(r.billingDay).toBe(29);\nexpect(r.localDateLabel).toBe('2024-02-29');",
        "rationale": "Naive setUTCMonth overflows 2024-01-31 +1 month to 2024-03-02; correct behavior clamps to the last valid day (2024-02-29)."
      },
      {
        "id": "edge_2",
        "probe": "EDGE",
        "name": "clamped billing instant combined with positive UTC offset label",
        "testCode": "const r = getNextBillingDateUtc('2024-01-31T20:00:00.000Z', 1, 600);\nexpect(r.nextUtcIso).toBe('2024-02-29T20:00:00.000Z');\nexpect(r.localDateLabel).toBe('2024-03-01');\nexpect(r.billingDay).toBe(29);",
        "rationale": "With UTC+600 the clamped Feb 29 20:00Z instant is Mar 1 locally; the overflow bug yields Mar 2 and a wrong label."
      },
      {
        "id": "security_1",
        "probe": "SECURITY",
        "name": "negative cycle count must be rejected, not silently produce a past billing date",
        "testCode": "const fn = target || exports.getNextBillingDateUtc;\nlet threw = false;\ntry {\n  fn('2024-01-31T00:00:00.000Z', -1, 0);\n} catch (e) {\n  threw = true;\n}\nexpect(threw).toBe(true);\n// sanity: a valid positive cycle must still work\nconst ok = fn('2024-01-15T00:00:00.000Z', 1, 0);\nexpect(typeof ok.nextUtcIso).toBe('string');",
        "rationale": "getNextBillingDateUtc accepts `cycles` with no validation. Passing a negative value (e.g. -1) silently rewinds the schedule into the past, letting a caller bypass the 'next billing date' invariant and potentially trigger duplicate/backdated charges. A hardened implementation must reject non-positive cycle counts."
      },
      {
        "id": "security_2",
        "probe": "SECURITY",
        "name": "malformed anchor date must raise a descriptive validation error, not a raw RangeError",
        "testCode": "const fn = target || exports.getNextBillingDateUtc;\nlet msg = '';\ntry {\n  fn('not-a-date', 1, 0);\n} catch (e) {\n  msg = String(e && e.message ? e.message : e);\n}\nexpect(msg.toLowerCase()).toContain('anchor');",
        "rationale": "An unparseable anchorUtcIso yields an Invalid Date; the naive code then calls toISOString() which throws a bare RangeError('Invalid time value') deep inside the function, leaking internals and giving callers no way to distinguish bad input from a runtime fault. A hardened implementation must validate the anchor and throw an error that names the offending parameter."
      },
      {
        "id": "concurrency_1",
        "probe": "CONCURRENCY",
        "name": "Concurrent month-end calls stay isolated and idempotent",
        "testCode": "const cases = [\n  ['2023-01-31T00:00:00.000Z', 1, 0, '2023-02-28', 28],\n  ['2024-01-31T00:00:00.000Z', 1, 0, '2024-02-29', 29],\n  ['2023-03-31T00:00:00.000Z', 1, 0, '2023-04-30', 30],\n  ['2023-05-31T00:00:00.000Z', 1, 0, '2023-06-30', 30],\n  ['2023-12-31T00:00:00.000Z', 1, 0, '2024-01-31', 31]\n];\nconst runs = await Promise.all(cases.map(([iso, c, off]) => Promise.resolve().then(() => target(iso, c, off))));\nruns.forEach((r, i) => {\n  expect(r.localDateLabel).toBe(cases[i][3]);\n  expect(r.billingDay).toBe(cases[i][4]);\n});\nconst again = await Promise.all(cases.map(([iso, c, off]) => Promise.resolve().then(() => target(iso, c, off))));\nagain.forEach((r, i) => {\n  expect(r).toEqual(runs[i]);\n  expect(r).not.toBe(runs[i]);\n});",
        "rationale": "Fires many overlapping (microtask-interleaved) calls with month-end anchors. Buggy setUTCMonth overflow yields Mar 03 / Mar 02 instead of clamped Feb 28 / Feb 29, and repeated runs must be deep-equal yet distinct objects (no shared mutable state)."
      },
      {
        "id": "invariant_1",
        "probe": "INVARIANT",
        "name": "Month-end clamping: Jan 31 + 1 cycle must land on Feb 28 (non-leap), not overflow into March",
        "testCode": "const r = target('2023-01-31T00:00:00.000Z', 1, 0);\nconst d = new Date(r.nextUtcIso);\nexpect(d.getUTCFullYear()).toBe(2023);\nexpect(d.getUTCMonth()).toBe(1); // February, not March\nexpect(d.getUTCDate()).toBe(28);\nexpect(r.billingDay).toBe(28);\nexpect(r.localDateLabel).toBe('2023-02-28');",
        "rationale": "Naive setUTCMonth overflows Jan 31 -> Mar 03 (non-leap). The domain invariant is that the resulting billing date must stay within the target month (month index = anchor month + cycles) and clamp to the last valid day. This fails on buggy code and passes on clamped code."
      },
      {
        "id": "invariant_2",
        "probe": "INVARIANT",
        "name": "Multi-cycle and leap-year clamping: Jan 31 + 3 -> Apr 30, and 2024-01-31 + 1 -> Feb 29",
        "testCode": "const a = target('2023-01-31T00:00:00.000Z', 3, 0);\nconst da = new Date(a.nextUtcIso);\nexpect(da.getUTCMonth()).toBe(3); // April\nexpect(da.getUTCDate()).toBe(30);\nexpect(a.billingDay).toBe(30);\n\nconst b = target('2024-01-31T00:00:00.000Z', 1, 0);\nconst db = new Date(b.nextUtcIso);\nexpect(db.getUTCMonth()).toBe(1); // February (leap)\nexpect(db.getUTCDate()).toBe(29);\nexpect(b.billingDay).toBe(29);\nexpect(b.localDateLabel).toBe('2024-02-29');",
        "rationale": "Invariant: for any cycles>=1, the result month index must equal (anchorMonth + cycles) mod 12 and the day must be clamped to the last day of that month. Naive setUTCMonth overflows (Jan 31 + 3 -> May 01; 2024-01-31 + 1 -> Mar 02). Clamped code yields Apr 30 and Feb 29 respectively."
      }
    ],
    "patch": {
      "rootCause": "The implementation used `Date.prototype.setUTCMonth`, which overflows when the anchor day exceeds the target month's length (e.g. Jan 31 -> Mar 02/03), instead of clamping to the last valid day. It also performed no input validation, so negative `cycles` silently produced past dates and malformed anchors surfaced as raw `RangeError: Invalid time value` without mentioning the anchor.",
      "strategy": "full_rewrite",
      "patchedCode": "export interface BillingScheduleResult {\n  nextUtcIso: string;\n  localDateLabel: string;\n  billingDay: number;\n}\n\nfunction pad2(n: number): string {\n  return String(n).padStart(2, '0');\n}\n\nexport function getNextBillingDateUtc(\n  anchorUtcIso: string,\n  cycles = 1,\n  utcOffsetMinutes = 0\n): BillingScheduleResult {\n  const anchor = new Date(anchorUtcIso);\n  if (Number.isNaN(anchor.getTime())) {\n    throw new Error(\n      'Invalid anchor date: expected a valid ISO-8601 UTC timestamp, received ' +\n        JSON.stringify(anchorUtcIso)\n    );\n  }\n\n  if (!Number.isInteger(cycles) || cycles < 0) {\n    throw new Error(\n      'Invalid cycles: expected a non-negative integer, received ' + String(cycles)\n    );\n  }\n\n  if (!Number.isFinite(utcOffsetMinutes)) {\n    throw new Error(\n      'Invalid utcOffsetMinutes: expected a finite number, received ' +\n        String(utcOffsetMinutes)\n    );\n  }\n\n  const anchorYear = anchor.getUTCFullYear();\n  const anchorMonth = anchor.getUTCMonth();\n  const anchorDay = anchor.getUTCDate();\n\n  const totalMonths = anchorYear * 12 + anchorMonth + cycles;\n  const targetYear = Math.floor(totalMonths / 12);\n  const targetMonth = totalMonths - targetYear * 12;\n\n  // Last day of the target month (day 0 of the following month).\n  const lastDayOfTargetMonth = new Date(\n    Date.UTC(targetYear, targetMonth + 1, 0)\n  ).getUTCDate();\n  const clampedDay = Math.min(anchorDay, lastDayOfTargetMonth);\n\n  const next = new Date(\n    Date.UTC(\n      targetYear,\n      targetMonth,\n      clampedDay,\n      anchor.getUTCHours(),\n      anchor.getUTCMinutes(),\n      anchor.getUTCSeconds(),\n      anchor.getUTCMilliseconds()\n    )\n  );\n\n  const shiftedMs = next.getTime() + utcOffsetMinutes * 60_000;\n  const shifted = new Date(shiftedMs);\n  const localDateLabel =\n    shifted.getUTCFullYear() +\n    '-' +\n    pad2(shifted.getUTCMonth() + 1) +\n    '-' +\n    pad2(shifted.getUTCDate());\n\n  return {\n    nextUtcIso: next.toISOString(),\n    localDateLabel,\n    billingDay: next.getUTCDate(),\n  };\n}\n",
      "fixedBehaviors": [
        "Month-end anchors now clamp to the last valid day of the target month (Jan 31 + 1 -> Feb 28/29, Mar 31 + 1 -> Apr 30, etc.) instead of overflowing into the following month.",
        "Multi-cycle advancement uses absolute month arithmetic (year*12+month+cycles) so leap-year and cross-year boundaries are handled correctly.",
        "Negative or non-integer `cycles` values now throw a descriptive validation error instead of silently producing a past billing date.",
        "Malformed anchor timestamps now throw an Error whose message contains 'anchor' rather than a raw RangeError('Invalid time value').",
        "Time-of-day (hours/minutes/seconds/ms) is preserved from the anchor, keeping baseline mid-month and multi-cycle behavior intact.",
        "Each call returns a fresh result object, so concurrent invocations remain isolated and idempotent."
      ]
    },
    "totalWallMs": 9566,
    "notes": "Live Fireworks Nexus (model: \"auto\", Open-Weight Only) trace captured on 2026-12-15T02:12:27.816Z. Stage 3 (RED) & Stage 5 (GREEN) execute live in browser sandbox."
  }
};
