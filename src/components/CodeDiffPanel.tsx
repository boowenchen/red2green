import { useEffect, useRef, useState } from 'react';
import { EditorState, StateEffect, StateField } from '@codemirror/state';
import { Decoration, type DecorationSet, EditorView, lineNumbers, highlightActiveLine } from '@codemirror/view';
import { javascript } from '@codemirror/lang-javascript';
import { HighlightStyle, syntaxHighlighting } from '@codemirror/language';
import { tags } from '@lezer/highlight';
import { Check, Copy, Download, FileCode2, GitCompare, PackageCheck } from 'lucide-react';
import { buildExportableVitestFile } from '../core/orchestrator';
import type { AdversarialTestCase } from '../types/red2green';

const setErrorLineEffect = StateEffect.define<number | null>();

const errorLineField = StateField.define<DecorationSet>({
  create() {
    return Decoration.none;
  },
  update(decos, tr) {
    for (const eff of tr.effects) {
      if (eff.is(setErrorLineEffect)) {
        if (eff.value === null || eff.value < 1 || eff.value > tr.state.doc.lines) {
          return Decoration.none;
        }
        const line = tr.state.doc.line(eff.value);
        return Decoration.set([
          Decoration.line({ attributes: { class: 'cm-highlight-error-line' } }).range(line.from),
        ]);
      }
    }
    return decos.map(tr.changes);
  },
  provide: (f) => EditorView.decorations.from(f),
});

const swissHighlightStyle = HighlightStyle.define([
  { tag: tags.keyword, color: '#F59E0B', fontWeight: '600' },
  { tag: [tags.name, tags.deleted, tags.character, tags.propertyName, tags.macroName], color: '#E2E8F0' },
  { tag: [tags.function(tags.variableName), tags.labelName], color: '#7DD3FC' },
  { tag: [tags.color, tags.constant(tags.name), tags.standard(tags.name)], color: '#FDBA74' },
  { tag: [tags.definition(tags.name), tags.separator], color: '#F3F6FA' },
  { tag: [tags.typeName, tags.className, tags.number, tags.changed, tags.annotation], color: '#6EE7B7' },
  { tag: [tags.operator, tags.operatorKeyword, tags.url, tags.escape, tags.regexp], color: '#94A3B8' },
  { tag: [tags.meta, tags.comment], color: '#5B6778', fontStyle: 'italic' },
  { tag: tags.string, color: '#86EFAC' },
  { tag: tags.bool, color: '#F59E0B' },
]);

const swissTheme = EditorView.theme(
  {
    '&': {
      backgroundColor: '#07090C',
      color: '#F3F6FA',
    },
    '.cm-content': {
      caretColor: '#F59E0B',
      padding: '10px 0',
    },
    '.cm-cursor, .cm-dropCursor': {
      borderLeftColor: '#F59E0B',
    },
    '&.cm-focused .cm-selectionBackground, .cm-selectionBackground': {
      backgroundColor: 'rgba(245, 158, 11, 0.22)',
    },
    '.cm-gutters': {
      backgroundColor: '#0A0D12',
      color: '#5B6778',
      borderRight: '1px solid #1F2733',
    },
    '.cm-lineNumbers .cm-gutterElement': {
      padding: '0 8px 0 10px',
    },
  },
  { dark: true }
);

interface CodeDiffPanelProps {
  sourceCode: string;
  onChangeSource: (next: string) => void;
  filename: string;
  symbols: string[];
  targetName: string;
  onSelectTarget: (sym: string) => void;
  highlightedLine: number | null;
  unifiedDiff?: string;
  patchedCode?: string;
  patchRootCause?: string;
  tests: AdversarialTestCase[];
  onApplyPatchedCode: () => void;
  preflightError?: string;
}

export function CodeDiffPanel({
  sourceCode,
  onChangeSource,
  filename,
  symbols,
  targetName,
  onSelectTarget,
  highlightedLine,
  unifiedDiff,
  patchedCode,
  patchRootCause,
  tests,
  onApplyPatchedCode,
  preflightError,
}: CodeDiffPanelProps) {
  const [activeTab, setActiveTab] = useState<'source' | 'diff' | 'export'>('source');
  const [copiedKind, setCopiedKind] = useState<'patch' | 'tests' | null>(null);
  const hostRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<EditorView | null>(null);
  const onChangeRef = useRef(onChangeSource);
  onChangeRef.current = onChangeSource;

  useEffect(() => {
    if (!hostRef.current) return;
    const state = EditorState.create({
      doc: sourceCode,
      extensions: [
        lineNumbers(),
        highlightActiveLine(),
        javascript({ typescript: true, jsx: false }),
        syntaxHighlighting(swissHighlightStyle),
        swissTheme,
        errorLineField,
        EditorView.updateListener.of((update) => {
          if (update.docChanged) {
            onChangeRef.current(update.state.doc.toString());
          }
        }),
      ],
    });
    const view = new EditorView({ state, parent: hostRef.current });
    viewRef.current = view;
    return () => {
      view.destroy();
      viewRef.current = null;
    };
    // Mount once
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Sync external sourceCode updates (case switch, Inject Live Bug, GitHub Raw import)
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    const current = view.state.doc.toString();
    if (current !== sourceCode) {
      view.dispatch({
        changes: { from: 0, to: current.length, insert: sourceCode },
      });
    }
  }, [sourceCode]);

  // Highlight & scroll to failing line when clicking a test result
  useEffect(() => {
    const view = viewRef.current;
    if (!view) return;
    if (highlightedLine !== null && activeTab !== 'source') {
      setActiveTab('source');
    }
    const effects = [setErrorLineEffect.of(highlightedLine)];
    if (highlightedLine && highlightedLine >= 1 && highlightedLine <= view.state.doc.lines) {
      const line = view.state.doc.line(highlightedLine);
      view.dispatch({
        effects: [...effects, EditorView.scrollIntoView(line.from, { y: 'center' })],
      });
    } else {
      view.dispatch({ effects });
    }
  }, [highlightedLine, activeTab]);

  const exportTestContent = buildExportableVitestFile({
    filename,
    targetName: targetName || 'target',
    tests,
  });

  const handleCopy = async (kind: 'patch' | 'tests', content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedKind(kind);
      window.setTimeout(() => setCopiedKind(null), 1600);
    } catch {
      // Clipboard blocked in non-secure context
    }
  };

  const handleDownload = (downloadName: string, content: string) => {
    const blob = new Blob([content], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = downloadName;
    a.click();
    URL.revokeObjectURL(url);
  };

  return (
    <section className="workbench-col" aria-label="Source code and minimal unified diff">
      <div className="panel-header">
        <div className="tab-group" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'source'}
            className={`tab-btn ${activeTab === 'source' ? 'active' : ''}`}
            onClick={() => setActiveTab('source')}
          >
            <FileCode2 size={12} style={{ marginRight: 5, verticalAlign: -2 }} />
            Source
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'diff'}
            className={`tab-btn ${activeTab === 'diff' ? 'active' : ''}`}
            onClick={() => setActiveTab('diff')}
          >
            <GitCompare size={12} style={{ marginRight: 5, verticalAlign: -2 }} />
            Patch Diff
            {unifiedDiff && (
              <span
                style={{
                  marginLeft: 6,
                  width: 6,
                  height: 6,
                  display: 'inline-block',
                  borderRadius: '50%',
                  background: '#12B76A',
                }}
              />
            )}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeTab === 'export'}
            className={`tab-btn ${activeTab === 'export' ? 'active' : ''}`}
            onClick={() => setActiveTab('export')}
          >
            <PackageCheck size={12} style={{ marginRight: 5, verticalAlign: -2 }} />
            Export
          </button>
        </div>

        <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0, flexShrink: 1 }}>
          <span className="label-xs" style={{ flexShrink: 0 }}>Target</span>
          <select
            aria-label="Target function symbol"
            className="select-input"
            style={{ height: 24, fontSize: 11, width: '100%', maxWidth: 150, minWidth: 88, textOverflow: 'ellipsis' }}
            value={targetName}
            onChange={(e) => onSelectTarget(e.target.value)}
          >
            {symbols.length > 0 ? (
              symbols.map((sym) => (
                <option key={sym} value={sym}>
                  {sym}()
                </option>
              ))
            ) : (
              <option value={targetName || 'default'}>{targetName || 'default'}</option>
            )}
          </select>
        </div>
      </div>

      {preflightError && (
        <div
          style={{
            padding: '8px 12px',
            background: 'rgba(240, 68, 56, 0.12)',
            borderBottom: '1px solid rgba(240, 68, 56, 0.35)',
            color: '#FDA29B',
            fontSize: 12,
            fontFamily: 'var(--font-mono)',
          }}
        >
          PRE-FLIGHT BLOCKED: {preflightError}
        </div>
      )}

      {/* Keep CodeMirror mounted so cursor & undo history persist across tab switches */}
      <div
        ref={hostRef}
        className="cm-host"
        style={{ display: activeTab === 'source' ? 'block' : 'none' }}
      />

      {activeTab === 'diff' && (
        <div style={{ display: 'flex', flexDirection: 'column', flex: 1, minHeight: 0 }}>
          {patchRootCause && (
            <div
              style={{
                padding: '8px 12px',
                background: '#11151B',
                borderBottom: '1px solid #1F2733',
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'space-between',
                gap: 10,
              }}
            >
              <div style={{ fontSize: 12, color: '#D0D7E2', lineHeight: 1.4 }}>
                <span className="label-xs" style={{ color: '#12B76A', marginRight: 6 }}>
                  ROOT CAUSE
                </span>
                {patchRootCause}
              </div>
              {patchedCode && (
                <button type="button" className="btn btn-green" onClick={onApplyPatchedCode}>
                  Apply to Editor
                </button>
              )}
            </div>
          )}

          {unifiedDiff ? (
            <div className="diff-view scroller" role="region" aria-label="Unified git diff">
              {unifiedDiff.split('\n').map((line, i) => {
                let cls = 'diff-line';
                if (line.startsWith('+++') || line.startsWith('---') || line.startsWith('Index:') || line.startsWith('===')) {
                  cls += ' diff-line-meta';
                } else if (line.startsWith('@@')) {
                  cls += ' diff-line-hunk';
                } else if (line.startsWith('+')) {
                  cls += ' diff-line-add';
                } else if (line.startsWith('-')) {
                  cls += ' diff-line-del';
                }
                return (
                  <div key={i} className={cls}>
                    {line || ' '}
                  </div>
                );
              })}
            </div>
          ) : (
            <div
              style={{
                flex: 1,
                display: 'flex',
                alignItems: 'center',
                justifyContent: 'center',
                padding: 24,
                color: '#5B6778',
                fontSize: 12.5,
                textAlign: 'center',
              }}
            >
              Run RED→GREEN to generate a verified Structured Patch and client-computed Git Unified Diff.
            </div>
          )}
        </div>
      )}

      {activeTab === 'export' && (
        <div
          className="scroller"
          style={{
            flex: 1,
            minHeight: 0,
            overflow: 'auto',
            padding: 12,
            display: 'flex',
            flexDirection: 'column',
            gap: 12,
          }}
        >
          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div className="label-xs">Git-Applicable Patch</div>
                <div className="mono" style={{ fontSize: 12, color: '#F3F6FA' }}>
                  {filename.replace(/\.(ts|js|tsx|jsx)$/i, '')}.patch
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn"
                  disabled={!unifiedDiff}
                  onClick={() => unifiedDiff && handleCopy('patch', unifiedDiff)}
                >
                  {copiedKind === 'patch' ? <Check size={12} /> : <Copy size={12} />}
                  {copiedKind === 'patch' ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  className="btn btn-green"
                  disabled={!unifiedDiff}
                  onClick={() =>
                    unifiedDiff &&
                    handleDownload(`${filename.replace(/\.(ts|js|tsx|jsx)$/i, '')}.patch`, unifiedDiff)
                  }
                >
                  <Download size={12} />
                  .patch
                </button>
              </div>
            </div>
            <pre
              className="mono scroller"
              style={{
                margin: 0,
                padding: 10,
                background: '#07090C',
                border: '1px solid #1F2733',
                borderRadius: 4,
                fontSize: 11,
                maxHeight: 170,
                overflow: 'auto',
                color: '#8B98A9',
              }}
            >
              {unifiedDiff || '// No patch generated yet.'}
            </pre>
          </div>

          <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
            <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
              <div>
                <div className="label-xs">Standalone Vitest Regression Suite</div>
                <div className="mono" style={{ fontSize: 12, color: '#F3F6FA' }}>
                  {filename.replace(/\.(ts|js|tsx|jsx)$/i, '')}.test.ts ({tests.length} tests)
                </div>
              </div>
              <div style={{ display: 'flex', gap: 6 }}>
                <button
                  type="button"
                  className="btn"
                  disabled={tests.length === 0}
                  onClick={() => handleCopy('tests', exportTestContent)}
                >
                  {copiedKind === 'tests' ? <Check size={12} /> : <Copy size={12} />}
                  {copiedKind === 'tests' ? 'Copied' : 'Copy'}
                </button>
                <button
                  type="button"
                  className="btn btn-green"
                  disabled={tests.length === 0}
                  onClick={() =>
                    handleDownload(
                      `${filename.replace(/\.(ts|js|tsx|jsx)$/i, '')}.test.ts`,
                      exportTestContent
                    )
                  }
                >
                  <Download size={12} />
                  .test.ts
                </button>
              </div>
            </div>
            <pre
              className="mono scroller"
              style={{
                margin: 0,
                padding: 10,
                background: '#07090C',
                border: '1px solid #1F2733',
                borderRadius: 4,
                fontSize: 11,
                maxHeight: 220,
                overflow: 'auto',
                color: '#8B98A9',
              }}
            >
              {tests.length > 0 ? exportTestContent : '// Run verification to generate tests.'}
            </pre>
          </div>
        </div>
      )}

      <div
        style={{
          height: 28,
          padding: '0 12px',
          background: '#0C1016',
          borderTop: '1px solid #1F2733',
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          gap: 12,
          fontSize: 11,
          color: '#5B6778',
          flexShrink: 0,
        }}
      >
        <span className="mono" style={{ whiteSpace: 'nowrap', flexShrink: 0 }}>{filename}</span>
        <span
          className="mono"
          style={{ whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis', minWidth: 0 }}
        >
          sucrase · acorn AST · 0 requires
        </span>
      </div>
    </section>
  );
}
