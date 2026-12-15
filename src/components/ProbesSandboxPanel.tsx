import { AlertTriangle, CheckCircle2, Clock, Lock, ShieldAlert, XCircle } from 'lucide-react';
import type {
  PipelineStage,
  RunMode,
  TestExecutionResult,
  TurnTelemetry,
} from '../types/red2green';

interface ProbesSandboxPanelProps {
  mode: RunMode;
  stage: PipelineStage;
  turns: TurnTelemetry[];
  baselineLockedIds: string[];
  redResults: TestExecutionResult[];
  greenResults: TestExecutionResult[];
  selectedTestId: string | null;
  onSelectTest: (testId: string, line?: number) => void;
  circuitBreakerReason?: string;
  notice?: string;
  errorMessage?: string;
  sandboxMode?: 'null-origin' | 'cross-site' | 'node';
}

const PROBE_SLOTS: Array<{
  turnId: string;
  title: string;
  waveTag: string;
  subtitle: string;
}> = [
  {
    turnId: 'wave0_primer',
    title: 'Wave 0 · Primer',
    waveTag: 'BASELINE + EDGE',
    subtitle: 'Warms KV prefix cache first',
  },
  {
    turnId: 'wave1_security',
    title: 'Wave 1 · Security',
    waveTag: 'SECURITY',
    subtitle: 'Traversal, proto, negative bypass',
  },
  {
    turnId: 'wave1_concurrency',
    title: 'Wave 1 · Concurrency',
    waveTag: 'CONCURRENCY',
    subtitle: 'Promise.all race & state isolation',
  },
  {
    turnId: 'wave1_invariant',
    title: 'Wave 1 · Invariant',
    waveTag: 'INVARIANT',
    subtitle: 'Conservation & UTC clamping',
  },
];

function StatusPill({ status }: { status?: TestExecutionResult['status'] }) {
  if (!status) {
    return <span className="badge badge-neutral">PENDING</span>;
  }
  if (status === 'PASS') {
    return (
      <span className="badge badge-green">
        <CheckCircle2 size={10} /> GREEN
      </span>
    );
  }
  if (status === 'TIMEOUT') {
    return (
      <span className="badge badge-red">
        <Clock size={10} /> TIMEOUT
      </span>
    );
  }
  if (status === 'INVALID_TEST') {
    return (
      <span className="badge badge-amber">
        <AlertTriangle size={10} /> INVALID
      </span>
    );
  }
  return (
    <span className="badge badge-red">
      <XCircle size={10} /> RED
    </span>
  );
}

export function ProbesSandboxPanel({
  mode,
  stage,
  turns,
  baselineLockedIds,
  redResults,
  greenResults,
  selectedTestId,
  onSelectTest,
  circuitBreakerReason,
  notice,
  errorMessage,
  sandboxMode,
}: ProbesSandboxPanelProps) {
  const turnMap = new Map(turns.map((t) => [t.turnId, t]));
  const greenMap = new Map(greenResults.map((r) => [r.id, r]));
  const baselineSet = new Set(baselineLockedIds);

  const baselineTests = redResults.filter((r) => r.probe === 'BASELINE');
  const adversarialTests = redResults.filter((r) => r.probe !== 'BASELINE');
  const redFailCount = adversarialTests.filter((r) => r.status === 'FAIL' || r.status === 'TIMEOUT').length;
  const greenPassCount = greenResults.filter((r) => r.status === 'PASS').length;

  const selectedRed = redResults.find((r) => r.id === selectedTestId) ?? null;
  const selectedGreen = selectedTestId ? greenMap.get(selectedTestId) ?? null : null;

  return (
    <section className="workbench-col" aria-label="Wave probes and live sandbox verification matrix">
      <div className="panel-header">
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, minWidth: 0 }}>
          <span style={{ fontSize: 12.5, fontWeight: 600, whiteSpace: 'nowrap' }}>
            Wave 0→1 &amp; Sandbox
          </span>
          <span className="badge badge-neutral">{stage.replace(/_/g, ' ')}</span>
        </div>
        <span className="mono" style={{ fontSize: 10.5, color: '#5B6778', whiteSpace: 'nowrap' }}>
          {sandboxMode === 'cross-site'
            ? 'Cross-Site · 1-Test-1-Worker'
            : 'Null-Origin · 1-Test-1-Worker'}
        </span>
      </div>

      <div
        className="scroller"
        style={{
          flex: 1,
          minHeight: 0,
          overflow: 'auto',
          padding: 10,
          display: 'flex',
          flexDirection: 'column',
          gap: 10,
        }}
      >
        {circuitBreakerReason && (
          <div
            style={{
              padding: '10px 12px',
              background: 'rgba(240, 68, 56, 0.14)',
              border: '1px solid #F04438',
              borderRadius: 5,
              display: 'flex',
              gap: 8,
              alignItems: 'flex-start',
            }}
          >
            <ShieldAlert size={16} color="#F04438" style={{ flexShrink: 0, marginTop: 1 }} />
            <div style={{ fontSize: 12, color: '#FDA29B', lineHeight: 1.45 }}>
              <div style={{ fontWeight: 700, marginBottom: 2 }}>
                OPEN-WEIGHT CIRCUIT BREAKER TRIGGERED
              </div>
              {circuitBreakerReason}
            </div>
          </div>
        )}

        {errorMessage && (
          <div
            style={{
              padding: '9px 11px',
              background: 'rgba(240, 68, 56, 0.12)',
              border: '1px solid rgba(240, 68, 56, 0.4)',
              borderRadius: 5,
              fontSize: 12,
              color: '#FDA29B',
              fontFamily: 'var(--font-mono)',
            }}
          >
            {errorMessage}
          </div>
        )}

        {notice && (
          <div
            style={{
              padding: '8px 11px',
              background:
                mode === 'LOCAL_SANDBOX'
                  ? 'rgba(245, 158, 11, 0.10)'
                  : 'rgba(18, 183, 106, 0.10)',
              border:
                mode === 'LOCAL_SANDBOX'
                  ? '1px solid rgba(245, 158, 11, 0.35)'
                  : '1px solid rgba(18, 183, 106, 0.35)',
              borderRadius: 5,
              fontSize: 11.5,
              color: mode === 'LOCAL_SANDBOX' ? '#FCD34D' : '#6CE9A6',
              lineHeight: 1.4,
            }}
          >
            {notice}
          </div>
        )}

        {/* Wave 0 -> Wave 1 2x2 Telemetry Matrix */}
        <div>
          <div
            style={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'space-between',
              marginBottom: 6,
            }}
          >
            <span className="label-xs">Wave 0 Primer → Wave 1 Parallel Fan-Out</span>
            <span className="mono" style={{ fontSize: 10.5, color: '#5B6778' }}>
              model: &quot;auto&quot; · x-session-affinity
            </span>
          </div>

          <div className="probe-grid">
            {PROBE_SLOTS.map((slot) => {
              const t = turnMap.get(slot.turnId);
              const isStreaming = t?.status === 'streaming';
              return (
                <div key={slot.turnId} className={`probe-cell ${isStreaming ? 'streaming' : ''}`}>
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 4 }}>
                    <span style={{ fontSize: 11.5, fontWeight: 600, color: '#F3F6FA' }}>
                      {slot.title}
                    </span>
                    <span
                      className={`badge ${
                        t?.status === 'done'
                          ? 'badge-green'
                          : t?.status === 'streaming'
                            ? 'badge-amber'
                            : t?.status === 'error' || t?.status === 'circuit_broken'
                              ? 'badge-red'
                              : 'badge-neutral'
                      }`}
                    >
                      {t ? (t.status === 'done' ? 'OK' : t.status.toUpperCase()) : slot.waveTag}
                    </span>
                  </div>

                  {t ? (
                    <>
                      <div
                        className="mono"
                        style={{
                          fontSize: 10.5,
                          color: '#F59E0B',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={t.servedModel}
                      >
                        {t.servedModel}
                      </div>
                      <div
                        className="mono"
                        style={{
                          display: 'flex',
                          justifyContent: 'space-between',
                          fontSize: 10.5,
                          color: '#8B98A9',
                        }}
                      >
                        <span>TTFT {t.ttftMs}ms</span>
                        <span>{t.tps} tok/s</span>
                        <span style={{ color: t.cacheHitPct > 0 ? '#12B76A' : '#5B6778' }}>
                          KV {t.cacheHitPct}%
                        </span>
                      </div>
                    </>
                  ) : (
                    <div style={{ fontSize: 11, color: '#5B6778' }}>{slot.subtitle}</div>
                  )}
                </div>
              );
            })}
          </div>
        </div>

        {/* Real Sandbox Matrix: BASELINE LOCK + ADVERSARIAL RED -> GREEN */}
        <div style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="label-xs">Live Browser Sandbox Matrix</span>
            <div style={{ display: 'flex', gap: 6 }}>
              <span className="badge badge-green">
                <Lock size={10} /> BASELINE LOCK {baselineLockedIds.length}/{baselineTests.length}
              </span>
              <span className="badge badge-red">RED {redFailCount}</span>
              <span className="badge badge-green">
                GREEN {greenPassCount}/{redResults.length}
              </span>
            </div>
          </div>

          {redResults.length === 0 ? (
            <div
              className="card"
              style={{
                padding: '20px 14px',
                textAlign: 'center',
                color: '#5B6778',
                fontSize: 12,
              }}
            >
              Press <span className="mono" style={{ color: '#F59E0B' }}>RUN RED→GREEN</span> to execute isolated sandbox assertions (1 fresh Blob Worker per test).
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              {redResults.map((red) => {
                const green = greenMap.get(red.id);
                const isBaseline = red.probe === 'BASELINE';
                const isLocked = baselineSet.has(red.id);
                const isSelected = selectedTestId === red.id;

                return (
                  <button
                    key={red.id}
                    type="button"
                    className={`test-row ${isSelected ? 'selected' : ''}`}
                    onClick={() => onSelectTest(red.id, red.sourceLine)}
                  >
                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                      }}
                    >
                      <div style={{ display: 'flex', alignItems: 'center', gap: 6, minWidth: 0 }}>
                        <span
                          className={`badge ${isBaseline ? 'badge-green' : 'badge-amber'}`}
                          style={{ fontSize: 9.5 }}
                        >
                          {isLocked ? 'BASELINE LOCK' : red.probe}
                        </span>
                        <span
                          style={{
                            fontSize: 12,
                            fontWeight: 600,
                            overflow: 'hidden',
                            textOverflow: 'ellipsis',
                            whiteSpace: 'nowrap',
                          }}
                        >
                          {red.name}
                        </span>
                      </div>

                      <div style={{ display: 'flex', alignItems: 'center', gap: 4, flexShrink: 0 }}>
                        <StatusPill status={red.status} />
                        {green && (
                          <>
                            <span className="mono" style={{ fontSize: 10, color: '#5B6778' }}>
                              →
                            </span>
                            <StatusPill status={green.status} />
                          </>
                        )}
                      </div>
                    </div>

                    {red.errorMessage && red.status !== 'PASS' && (
                      <div
                        className="mono"
                        style={{
                          fontSize: 11,
                          color: '#FDA29B',
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                      >
                        {red.errorMessage}
                      </div>
                    )}

                    <div
                      className="mono"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 10,
                        color: '#5B6778',
                      }}
                    >
                      <span>
                        asserts: {red.assertionCount} · {red.durationMs}ms
                        {red.sourceLine ? ` · line ${red.sourceLine}` : ''}
                      </span>
                      <span>{green ? `patched: ${green.durationMs}ms` : 'click to inspect'}</span>
                    </div>
                  </button>
                );
              })}
            </div>
          )}

          {/* Selected Test Counterexample Inspector */}
          {selectedRed && (
            <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <span className="label-xs">Counterexample Inspector · {selectedRed.id}</span>
                {selectedRed.sourceLine && (
                  <span className="badge badge-amber">Line {selectedRed.sourceLine}</span>
                )}
              </div>
              <div style={{ fontSize: 11.5, color: '#C5CFDC' }}>{selectedRed.rationale}</div>
              {selectedRed.errorMessage && (
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    padding: '6px 8px',
                    background: 'rgba(240, 68, 56, 0.10)',
                    border: '1px solid rgba(240, 68, 56, 0.25)',
                    borderRadius: 4,
                    color: '#FDA29B',
                    whiteSpace: 'pre-wrap',
                    wordBreak: 'break-word',
                  }}
                >
                  RED: {selectedRed.errorMessage}
                  {selectedRed.expected !== undefined && `\nExpected: ${selectedRed.expected}`}
                  {selectedRed.actual !== undefined && `\nActual:   ${selectedRed.actual}`}
                </div>
              )}
              {selectedGreen && (
                <div
                  className="mono"
                  style={{
                    fontSize: 11,
                    padding: '6px 8px',
                    background:
                      selectedGreen.status === 'PASS'
                        ? 'rgba(18, 183, 106, 0.10)'
                        : 'rgba(240, 68, 56, 0.10)',
                    border:
                      selectedGreen.status === 'PASS'
                        ? '1px solid rgba(18, 183, 106, 0.28)'
                        : '1px solid rgba(240, 68, 56, 0.28)',
                    borderRadius: 4,
                    color: selectedGreen.status === 'PASS' ? '#6CE9A6' : '#FDA29B',
                  }}
                >
                  GREEN RE-RUN: {selectedGreen.status} ({selectedGreen.assertionCount} assertions in{' '}
                  {selectedGreen.durationMs}ms)
                  {selectedGreen.errorMessage ? ` — ${selectedGreen.errorMessage}` : ''}
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
