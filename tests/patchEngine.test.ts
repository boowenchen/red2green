import { describe, expect, it } from 'vitest';
import { applyStructuredPatch } from '../src/core/patchEngine';

const SAMPLE_SRC = `export function add(a: number, b: number): number {
  if (a < 0) {
    return 0;
  }
  return a + b;
}
`;

describe('Structured Patch Engine (3-Tier Unique Matcher + Unified Diff)', () => {
  it('Tier 1: applies exact unique hunk and computes standard git unified diff', () => {
    const res = applyStructuredPatch(
      SAMPLE_SRC,
      {
        rootCause: 'Reject negative values instead of silently returning 0',
        strategy: 'hunks',
        hunks: [
          {
            search: '  if (a < 0) {\n    return 0;\n  }',
            replace: '  if (a < 0 || b < 0) {\n    throw new Error("Negative input");\n  }',
          },
        ],
        fixedBehaviors: ['Throws on negative input'],
      },
      'add',
      'add.ts'
    );
    expect(res.ok).toBe(true);
    expect(res.matchTiers).toEqual(['exact']);
    expect(res.patchedCode).toContain('throw new Error("Negative input")');
    expect(res.unifiedDiff).toContain('--- a/add.ts');
    expect(res.unifiedDiff).toContain('+++ b/add.ts');
    expect(res.unifiedDiff).toContain('-    return 0;');
    expect(res.unifiedDiff).toContain('+    throw new Error("Negative input");');
  });

  it('Tier 2: matches hunk with trailing whitespace differences (trimEnd)', () => {
    const srcWithTrailing = SAMPLE_SRC.replace('return 0;', 'return 0;   ');
    const res = applyStructuredPatch(
      srcWithTrailing,
      {
        rootCause: 'Fix negative handling',
        strategy: 'hunks',
        hunks: [
          {
            search: '  if (a < 0) {\n    return 0;\n  }',
            replace: '  if (a < 0) {\n    throw new Error("neg");\n  }',
          },
        ],
        fixedBehaviors: [],
      },
      'add',
      'add.ts'
    );
    expect(res.ok).toBe(true);
    expect(res.matchTiers).toEqual(['trim_end']);
  });

  it('Tier 3: matches hunk with uniform indentation shift and preserves original indentation', () => {
    const res = applyStructuredPatch(
      SAMPLE_SRC,
      {
        rootCause: 'Fix negative handling',
        strategy: 'hunks',
        hunks: [
          {
            search: 'if (a < 0) {\n  return 0;\n}',
            replace: 'if (a < 0) {\n  throw new Error("neg");\n}',
          },
        ],
        fixedBehaviors: [],
      },
      'add',
      'add.ts'
    );
    expect(res.ok).toBe(true);
    expect(res.matchTiers).toEqual(['indent_shift']);
    expect(res.patchedCode).toContain('  if (a < 0) {\n    throw new Error("neg");\n  }');
  });

  it('rejects Anti-Ellipsis placeholders, No-Op patches, and removed target symbols', () => {
    const ellipsisRes = applyStructuredPatch(
      SAMPLE_SRC,
      {
        rootCause: 'test',
        strategy: 'full_rewrite',
        patchedCode: `export function add(a: number, b: number) {\n  // ... existing code\n  return a + b;\n}`,
        fixedBehaviors: [],
      },
      'add'
    );
    expect(ellipsisRes.ok).toBe(false);
    expect(ellipsisRes.error).toMatch(/Ellipsis/i);

    const noOpRes = applyStructuredPatch(
      SAMPLE_SRC,
      {
        rootCause: 'test',
        strategy: 'full_rewrite',
        patchedCode: SAMPLE_SRC,
        fixedBehaviors: [],
      },
      'add'
    );
    expect(noOpRes.ok).toBe(false);
    expect(noOpRes.error).toMatch(/No-Op/i);

    const renamedRes = applyStructuredPatch(
      SAMPLE_SRC,
      {
        rootCause: 'test',
        strategy: 'full_rewrite',
        patchedCode: `export function sum(a: number, b: number) { return a + b; }`,
        fixedBehaviors: [],
      },
      'add'
    );
    expect(renamedRes.ok).toBe(false);
    expect(renamedRes.error).toMatch(/target symbol "add"/i);
  });
});
