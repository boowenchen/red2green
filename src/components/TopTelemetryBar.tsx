import { Bug, FolderGit2, Play, RotateCcw, ShieldCheck, Square } from 'lucide-react';
import type { BuiltInCase, RunMode } from '../types/red2green';

interface TopTelemetryBarProps {
  cases: BuiltInCase[];
  activeCaseId: string;
  onSelectCase: (caseId: string) => void;
  mode: RunMode;
  isRunning: boolean;
  isModified: boolean;
  hasByokKey: boolean;
  ttftDisplay: string;
  peakTpsDisplay: string;
  warmCacheDisplay: string;
  savedDisplay: string;
  onInjectLiveBug: () => void;
  onResetCase: () => void;
  onOpenGithubModal: () => void;
  onOpenAuditDrawer: () => void;
  onRun: () => void;
  onAbort: () => void;
}

export function TopTelemetryBar({
  cases,
  activeCaseId,
  onSelectCase,
  mode,
  isRunning,
  isModified,
  hasByokKey,
  ttftDisplay,
  peakTpsDisplay,
  warmCacheDisplay,
  savedDisplay,
  onInjectLiveBug,
  onResetCase,
  onOpenGithubModal,
  onOpenAuditDrawer,
  onRun,
  onAbort,
}: TopTelemetryBarProps) {
  const modeMeta =
    mode === 'LIVE_NEXUS'
      ? { label: 'LIVE NEXUS (BYOK)', cls: 'badge-green' }
      : mode === 'LOCAL_SANDBOX'
        ? { label: 'LOCAL SANDBOX', cls: 'badge-amber' }
        : { label: 'VERIFIED TRACE', cls: 'badge-neutral' };

  return (
    <header className="top-bar">
      <div className="top-bar-left">
        <div style={{ display: 'flex', alignItems: 'center', gap: 7, flexShrink: 0 }}>
          <img src="/favicon.svg" alt="" width={22} height={22} />
          <span
            style={{
              fontWeight: 700,
              fontSize: 14,
              letterSpacing: '0.04em',
              color: '#F3F6FA',
            }}
          >
            RED<span style={{ color: '#F04438' }}>2</span>
            <span style={{ color: '#12B76A' }}>GREEN</span>
          </span>
        </div>

        <span className={`badge ${modeMeta.cls}`} title="Active execution mode">
          <span
            style={{
              width: 6,
              height: 6,
              borderRadius: '50%',
              background:
                mode === 'LIVE_NEXUS'
                  ? '#12B76A'
                  : mode === 'LOCAL_SANDBOX'
                    ? '#F59E0B'
                    : '#8B98A9',
            }}
          />
          {modeMeta.label}
        </span>

        <select
          aria-label="Select verification case"
          className="select-input"
          style={{ maxWidth: 185 }}
          value={activeCaseId}
          onChange={(e) => onSelectCase(e.target.value)}
          disabled={isRunning}
        >
          {cases.map((c) => (
            <option key={c.id} value={c.id}>
              {c.shortTitle}
            </option>
          ))}
          {activeCaseId === 'custom' && <option value="custom">Custom / GitHub</option>}
        </select>

        <button
          type="button"
          className="btn"
          onClick={onOpenGithubModal}
          disabled={isRunning}
          title="Import self-contained JS/TS file from GitHub blob or raw URL"
        >
          <FolderGit2 size={13} />
          GitHub Raw
        </button>

        <button
          type="button"
          className="btn btn-danger"
          onClick={onInjectLiveBug}
          disabled={isRunning}
          title="Mutate editor source code to test real live LOCAL SANDBOX execution"
        >
          <Bug size={13} />
          Inject Live Bug
        </button>

        {isModified && (
          <button
            type="button"
            className="btn"
            onClick={onResetCase}
            disabled={isRunning}
            title="Restore unmodified case source"
          >
            <RotateCcw size={13} />
            Reset
          </button>
        )}
      </div>

      <div className="top-bar-right">
        <div className="gauge-strip" aria-label="Telemetry gauges">
          <div className="gauge-cell">
            <span className="gauge-label">TTFT</span>
            <span className="gauge-value">{ttftDisplay}</span>
          </div>
          <div className="gauge-cell">
            <span className="gauge-label">Peak TPS</span>
            <span className="gauge-value" style={{ color: '#F59E0B' }}>
              {peakTpsDisplay}
            </span>
          </div>
          <div className="gauge-cell">
            <span className="gauge-label">Warm Cache</span>
            <span className="gauge-value" style={{ color: '#12B76A' }}>
              {warmCacheDisplay}
            </span>
          </div>
          <div className="gauge-cell">
            <span className="gauge-label">Est. Saved</span>
            <span className="gauge-value">{savedDisplay}</span>
          </div>
        </div>

        <button
          type="button"
          className={`btn ${hasByokKey ? 'btn-green' : ''}`}
          onClick={onOpenAuditDrawer}
          title="Open Fireworks Nexus Audit, BYOK Settings & Savings Ledger"
        >
          <ShieldCheck size={13} />
          Nexus Audit
        </button>

        {isRunning ? (
          <button type="button" className="btn btn-danger" onClick={onAbort}>
            <Square size={12} fill="currentColor" />
            ABORT RUN
          </button>
        ) : (
          <button
            type="button"
            className="btn btn-primary"
            onClick={onRun}
            title="Run 5-stage RED -> PATCH -> GREEN verification (Ctrl/Cmd + Enter)"
          >
            <Play size={12} fill="currentColor" />
            RUN RED→GREEN
          </button>
        )}
      </div>
    </header>
  );
}
