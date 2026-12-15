import { describe, expect, it } from 'vitest';
import { parseUsageSavingsResponse, protobufMoneyToUsd } from '../src/core/savings';

describe('Fireworks Usage Savings API Protobuf Money Parser', () => {
  it('converts Protobuf Money { units, nanos } cleanly without NaN', () => {
    expect(protobufMoneyToUsd({ currencyCode: 'USD', units: '2', nanos: 450_000_000 })).toBeCloseTo(2.45, 6);
    expect(protobufMoneyToUsd({ currencyCode: 'USD', nanos: 12_500_000 })).toBeCloseTo(0.0125, 6);
    expect(protobufMoneyToUsd(undefined)).toBe(0);
  });

  it('parses top-level total and usageSavings[] with string tokens and optional fractions', () => {
    const parsed = parseUsageSavingsResponse({
      total: {
        inputTokens: '125000',
        cacheReadInputTokens: '80000',
        outputTokens: '35000',
        actualCost: { currencyCode: 'USD', units: '0', nanos: 52000000 },
        baselineCost: { currencyCode: 'USD', units: '4', nanos: 500000000 },
        estimatedSavings: { currencyCode: 'USD', units: '4', nanos: 448000000 },
        estimatedSavingsFraction: 0.9884,
        cacheHitRateFraction: 0.64,
      },
      usageSavings: [
        {
          model: 'accounts/fireworks/models/deepseek-v4p1-flash-1017-ultrafast',
          inputTokens: '125000',
          cacheReadInputTokens: '80000',
          outputTokens: '35000',
          actualCost: { currencyCode: 'USD', units: '0', nanos: 52000000 },
          baselineCost: { currencyCode: 'USD', units: '4', nanos: 500000000 },
          estimatedSavings: { currencyCode: 'USD', units: '4', nanos: 448000000 },
        },
      ],
    });

    expect(parsed.total.inputTokens).toBe(125000);
    expect(parsed.total.cacheReadInputTokens).toBe(80000);
    expect(parsed.total.outputTokens).toBe(35000);
    expect(parsed.total.actualCostUsd).toBeCloseTo(0.052, 6);
    expect(parsed.total.estimatedSavingsUsd).toBeCloseTo(4.448, 6);
    expect(parsed.total.savingsPct).toBeCloseTo(98.8, 1);
    expect(parsed.total.cacheHitPct).toBeCloseTo(64.0, 1);

    // Optional missing fractions safely map to null (displayed as N/A in UI)
    expect(parsed.rows).toHaveLength(1);
    expect(parsed.rows[0].model).toBe('deepseek-v4p1-flash-1017-ultrafast');
    expect(parsed.rows[0].savingsPct).toBeNull();
    expect(parsed.rows[0].cacheHitPct).toBeNull();
  });
});
