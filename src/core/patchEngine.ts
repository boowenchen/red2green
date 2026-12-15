import { createTwoFilesPatch } from 'diff';
import type { PatchApplicationResult, StructuredPatch, StructuredPatchHunk } from '../types/red2green';
import { preflightSource } from './transpiler';

const ELLIPSIS_PATTERNS = [
  /^\s*\/\/\s*\.\.\.\s*(?:existing|rest|unchanged|remaining|omitted|more|same)/im,
  /^\s*\/\*\s*\.\.\.\s*(?:existing|rest|unchanged|remaining|omitted)/im,
  /^\s*#\s*\.\.\.\s*(?:existing|rest|unchanged)/im,
  /^\s*\.\.\.\s*$/m,
];

export function hasEllipsisPlaceholder(code: string): boolean {
  return ELLIPSIS_PATTERNS.some((rx) => rx.test(code));
}

function normalizeNewlines(s: string): string {
  return s.replace(/\r\n/g, '\n');
}

function countOccurrences(haystack: string, needle: string): number {
  if (!needle) return 0;
  let count = 0;
  let idx = 0;
  while (true) {
    const found = haystack.indexOf(needle, idx);
    if (found === -1) break;
    count++;
    idx = found + Math.max(1, needle.length);
  }
  return count;
}

function getLeadingSpaces(line: string): number {
  const m = line.match(/^(\s*)/);
  return m ? m[1].replace(/\t/g, '  ').length : 0;
}

function reindentBlock(block: string, deltaSpaces: number): string {
  if (deltaSpaces === 0) return block;
  return block
    .split('\n')
    .map((line) => {
      if (!line.trim()) return '';
      if (deltaSpaces > 0) return ' '.repeat(deltaSpaces) + line;
      const toRemove = Math.min(-deltaSpaces, getLeadingSpaces(line));
      return line.slice(toRemove);
    })
    .join('\n');
}

/**
 * Three-tier unique matcher for a single { search, replace } hunk (v2.1 §4.2):
 * Tier 1: Exact substring match (must be unique: count === 1)
 * Tier 2: Line-wise `trimEnd()` match (must be unique)
 * Tier 3: Uniform indentation-shifted match (must be unique, shifts replacement by matching delta)
 */
function applySingleHunk(
  source: string,
  hunk: StructuredPatchHunk
): { ok: true; next: string; tier: 'exact' | 'trim_end' | 'indent_shift' } | { ok: false; error: string } {
  const search = normalizeNewlines(hunk.search);
  const replace = normalizeNewlines(hunk.replace);

  if (!search.trim()) {
    return { ok: false, error: 'Patch hunk has an empty search block.' };
  }

  // Tier 1: Exact unique match
  const exactCount = countOccurrences(source, search);
  if (exactCount === 1) {
    return { ok: true, next: source.replace(search, () => replace), tier: 'exact' };
  }
  if (exactCount > 1) {
    return { ok: false, error: `Patch hunk search block matched ${exactCount} times (ambiguous).` };
  }

  // Tier 2: Line-wise trimEnd unique match
  const srcLines = source.split('\n');
  const searchLines = search.split('\n');
  const trimmedSearch = searchLines.map((l) => l.trimEnd());

  const tier2Matches: number[] = [];
  for (let i = 0; i <= srcLines.length - searchLines.length; i++) {
    let matched = true;
    for (let j = 0; j < searchLines.length; j++) {
      if (srcLines[i + j].trimEnd() !== trimmedSearch[j]) {
        matched = false;
        break;
      }
    }
    if (matched) tier2Matches.push(i);
  }

  if (tier2Matches.length === 1) {
    const startIdx = tier2Matches[0];
    const replaceLines = replace.split('\n');
    const nextLines = [
      ...srcLines.slice(0, startIdx),
      ...replaceLines,
      ...srcLines.slice(startIdx + searchLines.length),
    ];
    return { ok: true, next: nextLines.join('\n'), tier: 'trim_end' };
  }
  if (tier2Matches.length > 1) {
    return {
      ok: false,
      error: `Patch hunk matched ${tier2Matches.length} locations under trimEnd comparison (ambiguous).`,
    };
  }

  // Tier 3: Uniform indentation shift unique match
  const firstNonEmptySearchIdx = searchLines.findIndex((l) => l.trim().length > 0);
  if (firstNonEmptySearchIdx === -1) {
    return { ok: false, error: 'Patch hunk contains only whitespace.' };
  }

  const tier3Matches: Array<{ startIdx: number; delta: number }> = [];
  for (let i = 0; i <= srcLines.length - searchLines.length; i++) {
    const srcAnchor = srcLines[i + firstNonEmptySearchIdx];
    const searchAnchor = searchLines[firstNonEmptySearchIdx];
    if (srcAnchor.trim() !== searchAnchor.trim()) continue;

    const delta = getLeadingSpaces(srcAnchor) - getLeadingSpaces(searchAnchor);
    let matched = true;
    for (let j = 0; j < searchLines.length; j++) {
      const sLine = srcLines[i + j];
      const qLine = searchLines[j];
      if (!sLine.trim() && !qLine.trim()) continue;
      if (sLine.trim() !== qLine.trim()) {
        matched = false;
        break;
      }
      if (getLeadingSpaces(sLine) - getLeadingSpaces(qLine) !== delta) {
        matched = false;
        break;
      }
    }
    if (matched) {
      tier3Matches.push({ startIdx: i, delta });
    }
  }

  if (tier3Matches.length === 1) {
    const { startIdx, delta } = tier3Matches[0];
    const shiftedReplace = reindentBlock(replace, delta).split('\n');
    const nextLines = [
      ...srcLines.slice(0, startIdx),
      ...shiftedReplace,
      ...srcLines.slice(startIdx + searchLines.length),
    ];
    return { ok: true, next: nextLines.join('\n'), tier: 'indent_shift' };
  }
  if (tier3Matches.length > 1) {
    return {
      ok: false,
      error: `Patch hunk matched ${tier3Matches.length} locations under indent-shift comparison (ambiguous).`,
    };
  }

  return {
    ok: false,
    error: `Patch hunk could not be uniquely matched in source code (anchor: "${searchLines[firstNonEmptySearchIdx].trim().slice(0, 60)}").`,
  };
}

/**
 * Applies a StructuredPatch, enforces Anti-Ellipsis & No-Op guards, validates syntax & target symbol
 * via sucrase+acorn, and computes a standard Git-compatible Unified Diff using `diff`.
 */
export function applyStructuredPatch(
  originalSource: string,
  patch: StructuredPatch,
  targetName: string,
  filename = 'target.ts'
): PatchApplicationResult {
  const normalizedOriginal = normalizeNewlines(originalSource);
  let candidateCode = normalizedOriginal;
  const matchTiers: Array<'exact' | 'trim_end' | 'indent_shift' | 'full_rewrite'> = [];

  if (patch.strategy === 'hunks' && Array.isArray(patch.hunks) && patch.hunks.length > 0) {
    let working = normalizedOriginal;
    let hunksFailedError: string | null = null;

    for (const hunk of patch.hunks) {
      if (hasEllipsisPlaceholder(hunk.replace)) {
        hunksFailedError = 'Anti-Ellipsis Guard rejected patch hunk containing placeholder comments (`// ... existing code`).';
        break;
      }
      const res = applySingleHunk(working, hunk);
      if (!res.ok) {
        hunksFailedError = res.error;
        break;
      }
      working = res.next;
      matchTiers.push(res.tier);
    }

    if (hunksFailedError) {
      // Fallback to patchedCode if model also provided a clean full rewrite
      if (patch.patchedCode && patch.patchedCode.trim()) {
        candidateCode = normalizeNewlines(patch.patchedCode);
        matchTiers.length = 0;
        matchTiers.push('full_rewrite');
      } else {
        return { ok: false, error: hunksFailedError };
      }
    } else {
      candidateCode = working;
    }
  } else if (patch.patchedCode && patch.patchedCode.trim()) {
    candidateCode = normalizeNewlines(patch.patchedCode);
    matchTiers.push('full_rewrite');
  } else {
    return { ok: false, error: 'Structured patch contains neither hunks nor patchedCode.' };
  }

  // Anti-Ellipsis Guard
  if (hasEllipsisPlaceholder(candidateCode)) {
    return {
      ok: false,
      error: 'Anti-Ellipsis Guard rejected patched code containing omitted-code placeholder comments.',
    };
  }

  // No-Op Guard
  if (candidateCode.trim() === normalizedOriginal.trim()) {
    return {
      ok: false,
      error: 'No-Op Guard rejected patch: patched code is identical to original source.',
    };
  }

  // Syntax + Symbol Presence Pre-check via sucrase + acorn (<2ms)
  const preflight = preflightSource(candidateCode, targetName);
  if (!preflight.ok) {
    return {
      ok: false,
      error: `Patched code failed sucrase/acorn validation: ${preflight.error}`,
    };
  }

  if (targetName && !preflight.symbols.includes(targetName)) {
    return {
      ok: false,
      error: `Patched code removed or renamed required target symbol "${targetName}".`,
    };
  }

  // Compute 100% standard Git Unified Diff via `diff`
  const unifiedDiff = createTwoFilesPatch(
    `a/${filename}`,
    `b/${filename}`,
    normalizedOriginal,
    candidateCode,
    'original',
    'patched',
    { context: 3 }
  );

  return {
    ok: true,
    patchedCode: candidateCode,
    unifiedDiff,
    matchTiers,
  };
}
