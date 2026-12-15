import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { BUILT_IN_CASES } from './data/cases';
import { VERIFIED_TRACES } from './data/verified-traces';
import buildProofRaw from './data/build-proof.json';
import { preflightSource } from './core/transpiler';
import { BrowserSandboxManager } from './core/sandboxRunner';
import { runRed2GreenPipeline } from './core/orchestrator';
import type {
  BuildProofSnapshot,
  FireworksRegion,
  RunMode,
  RunSummary,
} from './types/red2green';
import { TopTelemetryBar } from './components/TopTelemetryBar';
import { CodeDiffPanel } from './components/CodeDiffPanel';
import { ProbesSandboxPanel } from './components/ProbesSandboxPanel';
import { VelocityWaterfallPanel } from './components/VelocityWaterfallPanel';
import { NexusAuditDrawer } from './components/NexusAuditDrawer';
import { GithubImportModal } from './components/GithubImportModal';

const SESSION_KEY_STORAGE = 'red2green_byok_nexus_key';
const SESSION_REGION_STORAGE = 'red2green_byok_region';

const buildProof = buildProofRaw as BuildProofSnapshot;

function readSessionStorage(key: string): string {
  try {
    return window.sessionStorage.getItem(key) || '';
  } catch {
    return '';
  }
}

export default function App() {
  const initialCase = BUILT_IN_CASES[0];

  const [activeCaseId, setActiveCaseId] = useState<string>(initialCase.id);
  const [sourceCode, setSourceCode] = useState<string>(initialCase.sourceCode);
  const [filename, setFilename] = useState<string>(initialCase.filename);
  const [targetName, setTargetName] = useState<string>(initialCase.targetName);

  const [apiKey, setApiKey] = useState<string>(() => readSessionStorage(SESSION_KEY_STORAGE));
  const [region, setRegion] = useState<FireworksRegion>(() =>
    readSessionStorage(SESSION_REGION_STORAGE) === 'us' ? 'us' : 'global'
  );

  const [runSummary, setRunSummary] = useState<RunSummary | null>(null);
  const [isRunning, setIsRunning] = useState(false);
  const [selectedTestId, setSelectedTestId] = useState<string | null>(null);
  const [highlightedLine, setHighlightedLine] = useState<number | null>(null);

  const [auditOpen, setAuditOpen] = useState(false);
  const [githubModalOpen, setGithubModalOpen] = useState(false);

  const sandboxRef = useRef<BrowserSandboxManager | null>(null);
  const abortRef = useRef<AbortController | null>(null);

  useEffect(() => {
    sandboxRef.current = new BrowserSandboxManager();
    return () => {
      abortRef.current?.abort();
      sandboxRef.current?.destroy();
    };
  }, []);

  const activeCase = useMemo(
    () => BUILT_IN_CASES.find((c) => c.id === activeCaseId) ?? null,
    [activeCaseId]
  );

  const matchedTrace = useMemo(
    () => (activeCase ? VERIFIED_TRACES[activeCase.id] ?? null : null),
    [activeCase]
  );

  const preflight = useMemo(
    () => preflightSource(sourceCode, targetName),
    [sourceCode, targetName]
  );

  useEffect(() => {
    if (preflight.ok && preflight.defaultTarget && !preflight.symbols.includes(targetName)) {
      setTargetName(preflight.defaultTarget);
    }
  }, [preflight, targetName]);

  const isModified = useMemo(() => {
    if (!activeCase) return true;
    return sourceCode.replace(/\r\n/g, '\n') !== activeCase.sourceCode.replace(/\r\n/g, '\n');
  }, [activeCase, sourceCode]);

  const effectiveMode: RunMode = useMemo(() => {
    if (apiKey.trim()) return 'LIVE_NEXUS';
    if (!isModified && matchedTrace) return 'VERIFIED_TRACE';
    return 'LOCAL_SANDBOX';
  }, [apiKey, isModified, matchedTrace]);

  const handleSelectCase = useCallback((caseId: string) => {
    const found = BUILT_IN_CASES.find((c) => c.id === caseId);
    if (!found) return;
    setActiveCaseId(found.id);
    setSourceCode(found.sourceCode);
    setFilename(found.filename);
    setTargetName(found.targetName);
    setRunSummary(null);
    setSelectedTestId(null);
    setHighlightedLine(null);
  }, []);

  const handleInjectLiveBug = useCallback(() => {
    if (activeCase) {
      const { search, replace } = activeCase.liveBugMutation;
      if (sourceCode.includes(search)) {
        setSourceCode(sourceCode.replace(search, replace));
      } else {
        setSourceCode(
          `${activeCase.sourceCode.replace(search, replace)}`
        );
      }
    } else {
      setSourceCode((prev) => `${prev}\n// LIVE INJECTED BUG MUTATION\n`);
    }
    setHighlightedLine(null);
  }, [activeCase, sourceCode]);

  const handleResetCase = useCallback(() => {
    if (!activeCase) return;
    setSourceCode(activeCase.sourceCode);
    setTargetName(activeCase.targetName);
    setHighlightedLine(null);
  }, [activeCase]);

  const handleSaveKeyAndRegion = useCallback((nextKey: string, nextRegion: FireworksRegion) => {
    setApiKey(nextKey);
    setRegion(nextRegion);
    try {
      if (nextKey) window.sessionStorage.setItem(SESSION_KEY_STORAGE, nextKey);
      else window.sessionStorage.removeItem(SESSION_KEY_STORAGE);
      window.sessionStorage.setItem(SESSION_REGION_STORAGE, nextRegion);
    } catch {
      // sessionStorage unavailable
    }
  }, []);

  const handleWipeKey = useCallback(() => {
    setApiKey('');
    try {
      window.sessionStorage.removeItem(SESSION_KEY_STORAGE);
    } catch {
      // ignore
    }
  }, []);

  const handleAbort = useCallback(() => {
    abortRef.current?.abort();
    sandboxRef.current?.destroy();
    setIsRunning(false);
  }, []);

  const handleRun = useCallback(async () => {
    if (isRunning) return;
    if (!sandboxRef.current) {
      sandboxRef.current = new BrowserSandboxManager();
    }

    const controller = new AbortController();
    abortRef.current = controller;
    setIsRunning(true);
    setSelectedTestId(null);
    setHighlightedLine(null);

    const activeTestsForLocalMode =
      runSummary && runSummary.tests.length > 0
        ? runSummary.tests
        : matchedTrace?.tests ?? [];

    try {
      const finalSummary = await runRed2GreenPipeline({
        sourceCode,
        filename,
        preferredTarget: targetName,
        apiKey: apiKey.trim() || null,
        region,
        matchedTrace,
        activeTestsForLocalMode,
        sandboxExecutor: sandboxRef.current.runSuite,
        signal: controller.signal,
        onProgress: (snap) => setRunSummary(snap),
      });
      setRunSummary(finalSummary);
      const firstFail = finalSummary.redResults.find((r) => r.status !== 'PASS');
      if (firstFail) {
        setSelectedTestId(firstFail.id);
        if (firstFail.sourceLine) setHighlightedLine(firstFail.sourceLine);
      }
    } catch (err) {
      if (!controller.signal.aborted) {
        setRunSummary((prev) => ({
          mode: effectiveMode,
          stage: 'ERROR',
          sourceHash: prev?.sourceHash || '',
          targetName,
          requestIds: prev?.requestIds || [],
          turns: prev?.turns || [],
          tests: prev?.tests || [],
          baselineLockedIds: prev?.baselineLockedIds || [],
          redResults: prev?.redResults || [],
          greenResults: prev?.greenResults || [],
          selfHealUsed: prev?.selfHealUsed || false,
          wallTimeMs: prev?.wallTimeMs || 0,
          errorMessage: err instanceof Error ? err.message : String(err),
        }));
      }
    } finally {
      setIsRunning(false);
    }
  }, [
    apiKey,
    effectiveMode,
    filename,
    isRunning,
    matchedTrace,
    region,
    runSummary,
    sourceCode,
    targetName,
  ]);

  // Keyboard shortcut: Cmd/Ctrl + Enter triggers RUN RED->GREEN
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'Enter') {
        e.preventDefault();
        void handleRun();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [handleRun]);

  // Compute top telemetry gauge numbers (strictly tabular-nums)
  const turns = runSummary?.turns ?? [];
  const validTurns = turns.filter((t) => t.status === 'done' || t.status === 'streaming');

  const ttftDisplay =
    validTurns.length > 0
      ? `${Math.min(...validTurns.map((t) => t.ttftMs || 99999))}ms`
      : '—';

  const peakTps =
    validTurns.length > 0 ? Math.max(...validTurns.map((t) => t.tps)) : 0;
  const peakTpsDisplay = peakTps > 0 ? `${Math.round(peakTps)} tok/s` : '—';

  const warmTurns = validTurns.filter((t) => t.wave !== 'WAVE_0');
  const warmCacheMax =
    warmTurns.length > 0
      ? Math.max(...warmTurns.map((t) => t.cacheHitPct))
      : validTurns.length > 0
        ? Math.max(...validTurns.map((t) => t.cacheHitPct))
        : 0;
  const warmCacheDisplay = validTurns.length > 0 ? `${warmCacheMax.toFixed(1)}%` : '—';

  const totalActualUsd = validTurns.reduce((s, t) => s + t.estimatedCostUsd, 0);
  const totalBaseUsd = validTurns.reduce((s, t) => s + t.estimatedRefCostUsd, 0);
  const savedPct =
    totalBaseUsd > 0 ? Math.max(0, Math.round(((totalBaseUsd - totalActualUsd) / totalBaseUsd) * 100)) : 0;
  const savedDisplay =
    validTurns.length > 0 ? `${savedPct}%` : `$${buildProof.totalEstimatedSavingsUsd.toFixed(2)}`;

  return (
    <div className="workbench-shell">
      <TopTelemetryBar
        cases={BUILT_IN_CASES}
        activeCaseId={activeCaseId}
        onSelectCase={handleSelectCase}
        mode={effectiveMode}
        isRunning={isRunning}
        isModified={isModified}
        hasByokKey={Boolean(apiKey.trim())}
        ttftDisplay={ttftDisplay}
        peakTpsDisplay={peakTpsDisplay}
        warmCacheDisplay={warmCacheDisplay}
        savedDisplay={savedDisplay}
        onInjectLiveBug={handleInjectLiveBug}
        onResetCase={handleResetCase}
        onOpenGithubModal={() => setGithubModalOpen(true)}
        onOpenAuditDrawer={() => setAuditOpen(true)}
        onRun={() => void handleRun()}
        onAbort={handleAbort}
      />

      <main className="workbench-grid">
        <CodeDiffPanel
          sourceCode={sourceCode}
          onChangeSource={(next) => {
            setSourceCode(next);
            setHighlightedLine(null);
          }}
          filename={filename}
          symbols={preflight.symbols}
          targetName={targetName}
          onSelectTarget={setTargetName}
          highlightedLine={highlightedLine}
          unifiedDiff={runSummary?.unifiedDiff}
          patchedCode={runSummary?.patchedCode}
          patchRootCause={runSummary?.patch?.rootCause}
          tests={runSummary?.tests ?? []}
          onApplyPatchedCode={() => {
            if (runSummary?.patchedCode) {
              setSourceCode(runSummary.patchedCode);
              setHighlightedLine(null);
            }
          }}
          preflightError={!preflight.ok ? preflight.error : undefined}
        />

        <ProbesSandboxPanel
          mode={effectiveMode}
          stage={runSummary?.stage ?? 'IDLE'}
          turns={turns}
          baselineLockedIds={runSummary?.baselineLockedIds ?? []}
          redResults={runSummary?.redResults ?? []}
          greenResults={runSummary?.greenResults ?? []}
          selectedTestId={selectedTestId}
          onSelectTest={(id, line) => {
            setSelectedTestId(id);
            setHighlightedLine(line ?? null);
          }}
          circuitBreakerReason={runSummary?.circuitBreakerReason}
          notice={runSummary?.notice}
          errorMessage={runSummary?.errorMessage}
          sandboxMode={runSummary?.sandboxMode}
        />

        <VelocityWaterfallPanel
          mode={effectiveMode}
          turns={turns}
          wallTimeMs={runSummary?.wallTimeMs ?? 0}
          capturedAtUtc={runSummary?.capturedAtUtc}
          requestIds={runSummary?.requestIds ?? []}
          selfHealUsed={runSummary?.selfHealUsed ?? false}
          isRunning={isRunning}
          onReverifyWarmCache={() => void handleRun()}
        />
      </main>

      <NexusAuditDrawer
        open={auditOpen}
        onClose={() => setAuditOpen(false)}
        apiKey={apiKey}
        region={region}
        onSaveKeyAndRegion={handleSaveKeyAndRegion}
        onWipeKey={handleWipeKey}
        currentRunTurns={turns}
        buildProof={buildProof}
      />

      <GithubImportModal
        open={githubModalOpen}
        onClose={() => setGithubModalOpen(false)}
        onImported={(code, importedFilename) => {
          setActiveCaseId('custom');
          setSourceCode(code);
          setFilename(importedFilename);
          setRunSummary(null);
          setSelectedTestId(null);
          setHighlightedLine(null);
        }}
      />
    </div>
  );
}
