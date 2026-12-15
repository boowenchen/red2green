import { transform } from 'sucrase';
import * as acorn from 'acorn';
import type { PreflightResult } from '../types/red2green';

const OOM_ALLOCATION_THRESHOLD = 5_000_000;

interface AcornNode {
  type: string;
  name?: string;
  value?: unknown;
  id?: AcornNode | null;
  callee?: AcornNode;
  arguments?: AcornNode[];
  object?: AcornNode;
  property?: AcornNode;
  declarations?: AcornNode[];
  init?: AcornNode | null;
  declaration?: AcornNode | null;
  left?: AcornNode;
  right?: AcornNode;
  expression?: AcornNode;
  body?: AcornNode | AcornNode[];
  [key: string]: unknown;
}

function walkAst(node: unknown, visitor: (n: AcornNode) => void): void {
  if (!node || typeof node !== 'object') return;
  if (Array.isArray(node)) {
    for (const item of node) walkAst(item, visitor);
    return;
  }
  const n = node as AcornNode;
  if (typeof n.type === 'string') {
    visitor(n);
  }
  for (const key of Object.keys(n)) {
    if (key === 'loc' || key === 'range' || key === 'start' || key === 'end') continue;
    const val = n[key];
    if (val && typeof val === 'object') {
      walkAst(val, visitor);
    }
  }
}

function getNumericLiteralValue(node: AcornNode | undefined): number | null {
  if (!node) return null;
  if (node.type === 'Literal' && typeof node.value === 'number') {
    return node.value;
  }
  return null;
}

function isExportableCallableExpr(node: AcornNode | null | undefined): boolean {
  if (!node) return false;
  return (
    node.type === 'FunctionExpression' ||
    node.type === 'ArrowFunctionExpression' ||
    node.type === 'ClassExpression'
  );
}

/**
 * Pre-flight compiler & AST validator (v2.1 §4.2 & §4.3):
 * 1. Transpiles TS -> CJS with `sucrase` transforms strictly set to `["typescript", "imports"]` (NEVER `"jsx"`, so TS generics `<T>(x: T)` never crash).
 * 2. Parses with `acorn` to validate syntax, block unsupported external `require(...)`, detect dense OOM bombs (`.fill()` / `TypedArray` / `.repeat()`), and extract callable symbols (default/named/bare functions, skipping enums/plain constants).
 */
export function preflightSource(
  sourceCode: string,
  preferredTarget?: string | null
): PreflightResult {
  const trimmed = sourceCode.trim();
  if (!trimmed) {
    return {
      ok: false,
      transpiledCode: '',
      symbols: [],
      defaultTarget: null,
      error: 'Source code is empty. Paste a self-contained JS/TS function or pick a built-in case.',
      warnings: [],
    };
  }

  let transpiledCode = '';
  try {
    const result = transform(sourceCode, {
      transforms: ['typescript', 'imports'],
      disableESTransforms: true,
    });
    transpiledCode = result.code;
  } catch (err) {
    return {
      ok: false,
      transpiledCode: '',
      symbols: [],
      defaultTarget: null,
      error: `TypeScript/JS syntax error during sucrase transpile: ${err instanceof Error ? err.message : String(err)}`,
      warnings: [],
    };
  }

  let ast: AcornNode;
  try {
    ast = acorn.parse(transpiledCode, {
      ecmaVersion: 'latest',
      sourceType: 'script',
      locations: true,
    }) as unknown as AcornNode;
  } catch (err) {
    return {
      ok: false,
      transpiledCode,
      symbols: [],
      defaultTarget: null,
      error: `JavaScript AST validation failed: ${err instanceof Error ? err.message : String(err)}`,
      warnings: [],
    };
  }

  const externalRequires: string[] = [];
  const oomDetections: string[] = [];
  const warnings: string[] = [];

  // Track callable declarations at top level
  const topLevelCallables = new Set<string>();
  const exportedCallables: string[] = [];
  const exportedAll = new Set<string>();

  const topBody = Array.isArray(ast.body) ? ast.body : [];
  for (const stmt of topBody) {
    if (stmt.type === 'FunctionDeclaration' && stmt.id?.name) {
      topLevelCallables.add(stmt.id.name);
    } else if (stmt.type === 'ClassDeclaration' && stmt.id?.name) {
      topLevelCallables.add(stmt.id.name);
    } else if (stmt.type === 'VariableDeclaration' && Array.isArray(stmt.declarations)) {
      for (const decl of stmt.declarations) {
        if (decl.id?.type === 'Identifier' && decl.id.name && isExportableCallableExpr(decl.init)) {
          topLevelCallables.add(decl.id.name);
        }
      }
    }
  }

  // Inspect full AST for external require, OOM bombs, and sucrase exports.* assignments
  walkAst(ast, (node) => {
    // 1. Block external require(...)
    if (
      node.type === 'CallExpression' &&
      node.callee?.type === 'Identifier' &&
      node.callee.name === 'require'
    ) {
      const arg0 = node.arguments?.[0];
      const modName =
        arg0 && arg0.type === 'Literal' && typeof arg0.value === 'string'
          ? arg0.value
          : '<dynamic>';
      externalRequires.push(modName);
    }

    // 2. Block dynamic import()
    if (node.type === 'ImportExpression') {
      externalRequires.push('<dynamic import()>');
    }

    // 3. Static OOM bomb guard:
    //    - new Uint8Array(1e9) / Int32Array / Float64Array / ArrayBuffer / BigInt64Array
    if (
      node.type === 'NewExpression' &&
      node.callee?.type === 'Identifier' &&
      /^(?:ArrayBuffer|SharedArrayBuffer|(?:Int|Uint|Float|BigInt|BigUint)\d+(?:Clamped)?Array)$/.test(
        node.callee.name || ''
      )
    ) {
      const size = getNumericLiteralValue(node.arguments?.[0]);
      if (size !== null && size >= OOM_ALLOCATION_THRESHOLD) {
        oomDetections.push(`new ${node.callee.name}(${size})`);
      }
    }

    //    - new Array(1e8).fill(...) or Array(1e8).fill(...)
    if (
      node.type === 'CallExpression' &&
      node.callee?.type === 'MemberExpression' &&
      node.callee.property?.type === 'Identifier' &&
      node.callee.property.name === 'fill'
    ) {
      const obj = node.callee.object;
      if (
        obj &&
        (obj.type === 'NewExpression' || obj.type === 'CallExpression') &&
        obj.callee?.type === 'Identifier' &&
        obj.callee.name === 'Array'
      ) {
        const size = getNumericLiteralValue(obj.arguments?.[0]);
        if (size !== null && size >= OOM_ALLOCATION_THRESHOLD) {
          oomDetections.push(`Array(${size}).fill(...)`);
        }
      }
    }

    //    - "...".repeat(1e8)
    if (
      node.type === 'CallExpression' &&
      node.callee?.type === 'MemberExpression' &&
      node.callee.property?.type === 'Identifier' &&
      node.callee.property.name === 'repeat'
    ) {
      const count = getNumericLiteralValue(node.arguments?.[0]);
      if (count !== null && count >= OOM_ALLOCATION_THRESHOLD) {
        oomDetections.push(`.repeat(${count})`);
      }
    }

    // 4. Collect `exports.foo = foo` generated by sucrase `imports` transform
    if (
      node.type === 'AssignmentExpression' &&
      node.left?.type === 'MemberExpression' &&
      node.left.object?.type === 'Identifier' &&
      node.left.object.name === 'exports' &&
      node.left.property?.type === 'Identifier' &&
      node.left.property.name &&
      node.left.property.name !== '__esModule'
    ) {
      const exportKey = node.left.property.name;
      exportedAll.add(exportKey);
      const rhs = node.right;
      const rhsIsCallable =
        isExportableCallableExpr(rhs) ||
        (rhs?.type === 'Identifier' && rhs.name && topLevelCallables.has(rhs.name));
      if (rhsIsCallable) {
        if (exportKey === 'default' && rhs?.type === 'Identifier' && rhs.name) {
          if (!exportedCallables.includes(rhs.name)) exportedCallables.push(rhs.name);
        } else if (!exportedCallables.includes(exportKey)) {
          exportedCallables.push(exportKey);
        }
      }
    }
  });

  if (externalRequires.length > 0) {
    const uniq = Array.from(new Set(externalRequires));
    return {
      ok: false,
      transpiledCode,
      symbols: [],
      defaultTarget: null,
      error: `Unsupported external module import detected (${uniq.join(', ')}). Red2Green sandbox runs self-contained JS/TS functions with zero network/npm dependencies. Inline helper logic or remove external imports.`,
      warnings,
    };
  }

  if (oomDetections.length > 0) {
    return {
      ok: false,
      transpiledCode,
      symbols: [],
      defaultTarget: null,
      error: `Static OOM guard blocked massive dense allocation (${oomDetections.join(', ')}). Browser Web Workers cannot enforce OS memory cgroups; dense allocations >= ${OOM_ALLOCATION_THRESHOLD.toLocaleString()} elements are rejected pre-execution.`,
      warnings,
    };
  }

  // Merge exported callables first, then bare top-level callables (skipping enums/plain constants)
  const symbolSet = new Set<string>();
  for (const name of exportedCallables) symbolSet.add(name);
  for (const name of topLevelCallables) symbolSet.add(name);
  const symbols = Array.from(symbolSet);

  // Append bindings for bare top-level callables so `exports[targetName]` always resolves in sandbox
  const bareExportsFooter = symbols
    .filter((name) => !exportedAll.has(name) && topLevelCallables.has(name))
    .map((name) => `if (typeof ${name} !== "undefined" && exports[${JSON.stringify(name)}] === undefined) { exports[${JSON.stringify(name)}] = ${name}; }`)
    .join('\n');

  const finalTranspiled = bareExportsFooter
    ? `${transpiledCode}\n${bareExportsFooter}\n`
    : transpiledCode;

  let defaultTarget: string | null = null;
  if (preferredTarget && symbols.includes(preferredTarget)) {
    defaultTarget = preferredTarget;
  } else if (symbols.length > 0) {
    defaultTarget = symbols[0];
  }

  if (!defaultTarget) {
    warnings.push('No top-level callable function or class detected; tests will receive the exports object.');
  }

  return {
    ok: true,
    transpiledCode: finalTranspiled,
    symbols,
    defaultTarget,
    warnings,
  };
}

/**
 * Validates testCode snippet with acorn (inside an async function wrapper) + OOM guard before executing.
 */
export function validateTestCodeSafety(testCode: string): { ok: boolean; error?: string } {
  try {
    const wrapped = `async function __r2g_test__(target, exports, expect, assert) {\n${testCode}\n}`;
    const ast = acorn.parse(wrapped, { ecmaVersion: 'latest', sourceType: 'script' }) as unknown as AcornNode;
    let oomError: string | null = null;
    walkAst(ast, (node) => {
      if (oomError) return;
      if (
        node.type === 'NewExpression' &&
        node.callee?.type === 'Identifier' &&
        /^(?:ArrayBuffer|SharedArrayBuffer|(?:Int|Uint|Float|BigInt|BigUint)\d+(?:Clamped)?Array)$/.test(
          node.callee.name || ''
        )
      ) {
        const size = getNumericLiteralValue(node.arguments?.[0]);
        if (size !== null && size >= OOM_ALLOCATION_THRESHOLD) {
          oomError = `Blocked dense TypedArray allocation (${size}) in test code.`;
        }
      }
      if (
        node.type === 'CallExpression' &&
        node.callee?.type === 'MemberExpression' &&
        node.callee.property?.type === 'Identifier' &&
        node.callee.property.name === 'fill'
      ) {
        const obj = node.callee.object;
        if (
          obj &&
          (obj.type === 'NewExpression' || obj.type === 'CallExpression') &&
          obj.callee?.type === 'Identifier' &&
          obj.callee.name === 'Array'
        ) {
          const size = getNumericLiteralValue(obj.arguments?.[0]);
          if (size !== null && size >= OOM_ALLOCATION_THRESHOLD) {
            oomError = `Blocked dense Array(${size}).fill() allocation in test code.`;
          }
        }
      }
    });
    if (oomError) return { ok: false, error: oomError };
    return { ok: true };
  } catch (err) {
    return {
      ok: false,
      error: `Invalid test syntax: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
