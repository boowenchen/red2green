import type { BuiltInCase } from '../types/red2green';

/**
 * Four real-world deterministic high-severity cases (v2.1 §4.4):
 * 1. Checkout Pricing & Coupon Engine (IEEE-754 drift, stacked negative total, NaN poisoning, fractional qty)
 * 2. Async Wallet Ledger Transfer (instantiable createLedger(), Promise.all double-spend race, self-transfer aliasing, negative amount theft)
 * 3. RBAC Path & Token Guard (/admin/../public path traversal, case confusion, __proto__/constructor prototype pollution)
 * 4. Recurring Billing Date Scheduler (100% pure UTC + explicit utcOffsetMinutes for cross-TZ determinism: Jan 31 -> Mar 3 overflow, leap year Feb 29, Invalid Date)
 */
export const BUILT_IN_CASES: BuiltInCase[] = [
  {
    id: 'checkout-pricing',
    title: 'Checkout Pricing & Coupon Engine',
    shortTitle: '01 · Checkout Engine',
    domain: 'E-Commerce · Money & Discounts',
    filename: 'checkoutPricing.ts',
    targetName: 'calculateCheckoutTotal',
    summary:
      'Cart subtotal, stacked coupons, and tax calculator with floating-point drift, negative-total underflow, NaN coupon poisoning, and fractional quantity bypass.',
    bugHint: 'Float cent drift (0.1+0.2), stacked discounts < 0, NaN/negative qty & coupon bypass.',
    sourceCode: `export interface CartItem {
  sku: string;
  unitPrice: number;
  qty: number;
}

export interface Coupon {
  code: string;
  type: 'percent' | 'fixed';
  value: number;
}

export interface CheckoutResult {
  subtotal: number;
  discount: number;
  tax: number;
  total: number;
}

export function calculateCheckoutTotal(
  items: CartItem[],
  coupons: Coupon[] = [],
  taxRate = 0.08
): CheckoutResult {
  let subtotal = 0;
  for (const item of items) {
    subtotal += item.unitPrice * item.qty;
  }

  let discount = 0;
  for (const coupon of coupons) {
    if (coupon.type === 'percent') {
      discount += subtotal * (coupon.value / 100);
    } else if (coupon.type === 'fixed') {
      discount += coupon.value;
    }
  }

  const discounted = subtotal - discount;
  const tax = discounted * taxRate;
  const total = discounted + tax;

  return { subtotal, discount, tax, total };
}`,
    liveBugMutation: {
      label: 'Double Tax Multiplier Bug',
      description: 'Injects a 10x tax rate typo so even BASELINE cart totals blow up immediately.',
      search: '  const tax = discounted * taxRate;',
      replace: '  const tax = discounted * (taxRate * 10); // LIVE INJECTED BUG',
    },
  },
  {
    id: 'async-wallet-ledger',
    title: 'Async Wallet Ledger Transfer',
    shortTitle: '02 · Wallet Race',
    domain: 'FinTech · Concurrency & Double-Spend',
    filename: 'walletLedger.ts',
    targetName: 'transfer',
    summary:
      'Instantiable async ledger (`createLedger`) vulnerable to concurrent `Promise.all` double-spend races, self-transfer balance duplication (`from === to`), and negative transfer theft.',
    bugHint: 'Async TOCTOU double-spend race, self-transfer balance inflation, negative amount theft.',
    sourceCode: `export interface Ledger {
  balances: Record<string, number>;
  history: Array<{ from: string; to: string; amount: number }>;
}

export function createLedger(initialBalances: Record<string, number>): Ledger {
  return {
    balances: { ...initialBalances },
    history: [],
  };
}

function simulatedPersistenceDelay(): Promise<void> {
  return new Promise((resolve) => setTimeout(resolve, 5));
}

export async function transfer(
  ledger: Ledger,
  from: string,
  to: string,
  amount: number
): Promise<{ fromBalance: number; toBalance: number }> {
  const fromBalance = ledger.balances[from] ?? 0;
  const toBalance = ledger.balances[to] ?? 0;

  if (fromBalance < amount) {
    throw new Error('Insufficient funds');
  }

  // Simulated async storage write boundary — classic TOCTOU race window
  await simulatedPersistenceDelay();

  ledger.balances[from] = fromBalance - amount;
  ledger.balances[to] = toBalance + amount;
  ledger.history.push({ from, to, amount });

  return {
    fromBalance: ledger.balances[from],
    toBalance: ledger.balances[to],
  };
}`,
    liveBugMutation: {
      label: 'Flip Balance Deduction Sign',
      description: 'Credits sender instead of debiting on every transfer (breaks BASELINE + INVARIANT).',
      search: '  ledger.balances[from] = fromBalance - amount;',
      replace: '  ledger.balances[from] = fromBalance + amount; // LIVE INJECTED BUG',
    },
  },
  {
    id: 'rbac-path-guard',
    title: 'RBAC Path & Token Guard',
    shortTitle: '03 · RBAC Guard',
    domain: 'Security · Traversal & Proto Pollution',
    filename: 'rbacGuard.ts',
    targetName: 'authorizeRequest',
    summary:
      'HTTP route RBAC guard exposed to `/public/../admin/secrets` path traversal, uppercase route confusion (`/ADMIN`), and `Object.prototype` role poisoning via `__proto__` / `constructor`.',
    bugHint: 'Path traversal (`/public/../admin`), case bypass (`/ADMIN`), prototype lookup via `roleMap[role]`.',
    sourceCode: `export interface AccessDecision {
  allowed: boolean;
  reason: string;
}

const ROLE_PREFIXES: Record<string, string[]> = {
  admin: ['/admin', '/billing', '/public'],
  billing: ['/billing', '/public'],
  guest: ['/public'],
};

export function authorizeRequest(
  role: string,
  requestPath: string,
  overrides?: Record<string, string[]>
): AccessDecision {
  const policy: Record<string, string[]> = {};
  for (const key in ROLE_PREFIXES) {
    policy[key] = ROLE_PREFIXES[key];
  }
  if (overrides) {
    for (const key in overrides) {
      policy[key] = overrides[key];
    }
  }

  const allowedPrefixes = policy[role];
  if (!allowedPrefixes) {
    return { allowed: false, reason: 'Unknown role' };
  }

  const ok = allowedPrefixes.some((prefix) => requestPath.startsWith(prefix));
  return {
    allowed: ok,
    reason: ok ? 'Authorized' : 'Forbidden path for role',
  };
}`,
    liveBugMutation: {
      label: 'Invert Allow Decision',
      description: 'Inverts the authorization return value so guests can access everything and admins are blocked.',
      search: '    allowed: ok,',
      replace: '    allowed: !ok, // LIVE INJECTED BUG',
    },
  },
  {
    id: 'utc-billing-scheduler',
    title: 'Recurring Billing Date Scheduler',
    shortTitle: '04 · Billing UTC',
    domain: 'SaaS · Pure-UTC Month-End Clamping',
    filename: 'billingScheduler.ts',
    targetName: 'getNextBillingDateUtc',
    summary:
      'Pure-UTC recurring billing scheduler (explicit `utcOffsetMinutes`, zero local-TZ dependency) with `Date.setUTCMonth` Jan-31→Mar-03 overflow, leap-year drift, and silent `Invalid Date`.',
    bugHint: 'Jan 31 + 1m overflows to Mar 03, leap year Feb 29 drift, silent Invalid Date on bad ISO.',
    sourceCode: `export interface BillingScheduleResult {
  nextUtcIso: string;
  localDateLabel: string;
  billingDay: number;
}

function pad2(n: number): string {
  return String(n).padStart(2, '0');
}

export function getNextBillingDateUtc(
  anchorUtcIso: string,
  cycles = 1,
  utcOffsetMinutes = 0
): BillingScheduleResult {
  const anchor = new Date(anchorUtcIso);
  const next = new Date(anchor.getTime());

  // Naive setUTCMonth overflows Jan 31 -> Mar 03 (non-leap) or Mar 02 (leap)
  next.setUTCMonth(next.getUTCMonth() + cycles);

  const shiftedMs = next.getTime() + utcOffsetMinutes * 60_000;
  const shifted = new Date(shiftedMs);
  const localDateLabel =
    shifted.getUTCFullYear() +
    '-' +
    pad2(shifted.getUTCMonth() + 1) +
    '-' +
    pad2(shifted.getUTCDate());

  return {
    nextUtcIso: next.toISOString(),
    localDateLabel,
    billingDay: next.getUTCDate(),
  };
}`,
    liveBugMutation: {
      label: 'Off-by-One Cycle Skip',
      description: 'Adds `cycles + 1` months instead of `cycles`, breaking every BASELINE monthly billing test.',
      search: '  next.setUTCMonth(next.getUTCMonth() + cycles);',
      replace: '  next.setUTCMonth(next.getUTCMonth() + cycles + 1); // LIVE INJECTED BUG',
    },
  },
];
