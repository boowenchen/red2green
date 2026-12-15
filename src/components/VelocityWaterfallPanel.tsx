import { CheckCircle2, Flame, Info, RefreshCw, ShieldCheck, ShieldX } from 'lucide-react';
import type { RunMode, TurnTelemetry } from '../types/red2green';

interface VelocityWaterfallPanelProps {
  mode: RunMode;
  turns: TurnTelemetry[];
  wallTimeMs: number;
  capturedAtUtc?: string;
  requestIds: string[];
  selfHealUsed: boolean;
  isRunning: boolean;
  onReverifyWarmCache: () => void;
}

const REFERENCE_TPS = 65; // Standard slower frontier model throughput reference (v2.1 §6)
const REFERENCE_TTFT_SEC_PER_STAGE = 2.4;

export function VelocityWaterfallPanel({
  mode,
  turns,
  wallTimeMs,
  capturedAtUtc,
  requestIds,
  selfHealUsed,
  isRunning,
  onReverifyWarmCache,
}: VelocityWaterfallPanelProps) {
  const completedTurns = turns.filter((t) => t.status === 'done' || t.status === 'streaming');
  const totalOutputTokens = completedTurns.reduce((s, t) => s + t.completionTokens, 0);
  const totalPromptTokens = completedTurns.reduce((s, t) => s + t.promptTokens, 0);
  const totalCachedTokens = completedTurns.reduce((s, t) => s + t.cachedTokens, 0);
  const totalActualCost = completedTurns.reduce((s, t) => s + t.estimatedCostUsd, 0);
  const totalBaselineCost = completedTurns.reduce((s, t) => s + t.estimatedRefCostUsd, 0);

  // Use measured live wall time for LIVE_NEXUS, or captured inference wall time for VERIFIED_TRACE
  const capturedInferenceWallMs =
    mode === 'VERIFIED_TRACE' && completedTurns.length > 0
      ? Math.max(
          wallTimeMs,
          completedTurns
            .filter((t) => t.wave === 'WAVE_0' || t.wave === 'STAGE_4' || t.wave === 'SELF_HEAL')
            .reduce((s, t) => s + t.totalMs, 0) +
            Math.max(
              0,
              ...completedTurns.filter((t) => t.wave === 'WAVE_1').map((t) => t.totalMs)
            )
        )
      : wallTimeMs;

  const measuredSec = Math.max(0.1, capturedInferenceWallMs / 1000);
  const effectiveStages = Math.max(
    1,
    (completedTurns.some((t) => t.wave === 'WAVE_0') ? 1 : 0) +
      (completedTurns.some((t) => t.wave === 'WAVE_1') ? 1 : 0) +
      (completedTurns.some((t) => t.wave === 'STAGE_4') ? 1 : 0) +
      (completedTurns.some((t) => t.wave === 'SELF_HEAL') ? 1 : 0)
  );
  const estimatedRefSec =
    totalOutputTokens > 0
      ? totalOutputTokens / REFERENCE_TPS + effectiveStages * REFERENCE_TTFT_SEC_PER_STAGE
      : 0;

  const speedupRatio =
    estimatedRefSec > 0 && measuredSec > 0
      ? Math.round((estimatedRefSec / measuredSec) * 10) / 10
      : 0;

  const measuredBarPct =
    estimatedRefSec > 0 ? Math.min(100, Math.max(6, (measuredSec / estimatedRefSec) * 100)) : 0;

  const hasClosedWeight = turns.some((t) => !t.isOpenWeight);
  const overallCachePct =
    totalPromptTokens > 0 ? Math.round((totalCachedTokens / totalPromptTokens) * 1000) / 10 : 0;

  const firstReqShort = requestIds[0] ? requestIds[0].slice(0, 18) : '';

  return (
    <section className="workbench-col" aria-label="Honest Velocity Comparison and KV-Cache Waterfall">
      <div className="panel-header">
        <span style={{ fontSize: 12.5, fontWeight: 600 }}>Velocity &amp; Router Waterfall</span>
        <span className={`badge ${hasClosedWeight ? 'badge-red' : 'badge-green'}`}>
          {hasClosedWeight ? (
            <>
              <ShieldX size={10} /> CLOSED ROUTE
            </>
          ) : (
            <>
              <ShieldCheck size={10} /> OPEN-WEIGHT
            </>
          )}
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
        {/* Honest Velocity Comparison Card (Rules §8 compliant) */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 9 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 6 }}>
            <span className="label-xs" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <Flame size={12} color="#F59E0B" /> Honest Velocity Race
            </span>
            {speedupRatio > 1 && (
              <span className="badge badge-amber">{speedupRatio}x FASTER REF</span>
            )}
          </div>

          {/* Upper track: MEASURED / CAPTURED */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 4 }}>
              <span className="mono" style={{ fontSize: 10, fontWeight: 700, color: '#F59E0B' }}>
                {mode === 'LIVE_NEXUS'
                  ? 'MEASURED · LIVE STREAM'
                  : mode === 'LOCAL_SANDBOX'
                    ? 'MEASURED · LOCAL SANDBOX'
                    : 'CAPTURED TRACE · NEXUS AUTO'}
              </span>
              <span className="mono" style={{ fontSize: 12, fontWeight: 700, color: '#F3F6FA' }}>
                {completedTurns.length > 0 || mode === 'LOCAL_SANDBOX'
                  ? `${measuredSec.toFixed(2)}s`
                  : '—'}
              </span>
            </div>
            <div className="velocity-track">
              <div
                className="velocity-fill-amber"
                style={{ width: `${completedTurns.length > 0 ? measuredBarPct : 0}%` }}
              />
            </div>
            {mode === 'VERIFIED_TRACE' && capturedAtUtc && (
              <div className="mono" style={{ fontSize: 9.5, color: '#5B6778' }}>
                UTC {capturedAtUtc.replace('T', ' ').slice(0, 19)}Z
                {firstReqShort ? ` · ${firstReqShort}…` : ''}
              </div>
            )}
          </div>

          {/* Lower track: ESTIMATED REFERENCE @ 65 tok/s */}
          <div style={{ display: 'flex', flexDirection: 'column', gap: 4 }}>
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'baseline', gap: 4 }}>
              <span
                className="mono"
                style={{ fontSize: 10, color: '#8B98A9', display: 'inline-flex', alignItems: 'center', gap: 4 }}
                title="Formula: total_output_tokens / 65 + stages * 2.4s reference TTFT. Calculated reference comparison, NOT a concurrent live benchmark."
              >
                ESTIMATED REFERENCE @ {REFERENCE_TPS} tok/s
                <Info size={10} color="#5B6778" />
              </span>
              <span className="mono" style={{ fontSize: 12, color: '#8B98A9' }}>
                {estimatedRefSec > 0 ? `~${estimatedRefSec.toFixed(1)}s` : '—'}
              </span>
            </div>
            <div className="velocity-track">
              <div
                className="velocity-fill-muted"
                style={{ width: `${estimatedRefSec > 0 ? 100 : 0}%` }}
              />
            </div>
            <div style={{ fontSize: 10, color: '#5B6778', lineHeight: 1.35 }}>
              Formula: <span className="mono">{totalOutputTokens} tok / 65 + {effectiveStages}×2.4s</span>{' '}
              (estimated throughput reference, not a concurrent live run).
            </div>
          </div>

          <button
            type="button"
            className="btn"
            style={{ width: '100%' }}
            disabled={isRunning}
            onClick={onReverifyWarmCache}
            title="Re-run with identical sourceHash x-session-affinity to verify warm KV prefix cache behavior"
          >
            <RefreshCw size={12} />
            {mode === 'LIVE_NEXUS' ? 'Re-verify with Warm Cache' : 'Re-run Real Sandbox Verification'}
          </button>
        </div>

        {/* Per-Turn Router & KV-Cache Waterfall */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 8 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="label-xs">Per-Turn Router &amp; KV Waterfall</span>
            <span className="mono" style={{ fontSize: 10.5, color: '#12B76A' }}>
              KV {overallCachePct}%
            </span>
          </div>

          {turns.length === 0 ? (
            <div style={{ fontSize: 11.5, color: '#5B6778', padding: '8px 0' }}>
              No Fireworks Nexus turns recorded yet.
            </div>
          ) : (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 7 }}>
              {turns.map((t) => {
                const answerTokens = Math.max(0, t.completionTokens - t.reasoningTokens);
                return (
                  <div
                    key={t.turnId}
                    style={{
                      padding: '7px 8px',
                      background: '#0A0D12',
                      border: `1px solid ${
                        !t.isOpenWeight
                          ? '#F04438'
                          : t.status === 'streaming'
                            ? 'rgba(245, 158, 11, 0.4)'
                            : '#1F2733'
                      }`,
                      borderRadius: 4,
                      display: 'flex',
                      flexDirection: 'column',
                      gap: 4,
                    }}
                  >
                    <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', gap: 6 }}>
                      <span style={{ fontSize: 11, fontWeight: 600, color: '#F3F6FA' }}>{t.label}</span>
                      <span className="mono" style={{ fontSize: 10.5, color: '#F59E0B', fontWeight: 600 }}>
                        {t.tps} tok/s
                      </span>
                    </div>

                    <div
                      style={{
                        display: 'flex',
                        alignItems: 'center',
                        justifyContent: 'space-between',
                        gap: 6,
                      }}
                    >
                      <span
                        className="mono"
                        style={{
                          fontSize: 10,
                          color: t.isOpenWeight ? '#6CE9A6' : '#FDA29B',
                          display: 'inline-flex',
                          alignItems: 'center',
                          gap: 4,
                          overflow: 'hidden',
                          textOverflow: 'ellipsis',
                          whiteSpace: 'nowrap',
                        }}
                        title={t.servedModel}
                      >
                        <CheckCircle2 size={10} />
                        {t.servedModel}
                      </span>
                      <span className="mono" style={{ fontSize: 10, color: '#8B98A9', flexShrink: 0 }}>
                        TTFT {t.ttftMs}ms
                      </span>
                    </div>

                    {/* KV Cache bar */}
                    <div className="velocity-track" style={{ height: 5 }}>
                      <div
                        className="velocity-fill-green"
                        style={{ width: `${Math.min(100, t.cacheHitPct)}%` }}
                      />
                    </div>

                    <div
                      className="mono"
                      style={{
                        display: 'flex',
                        justifyContent: 'space-between',
                        fontSize: 9.5,
                        color: '#5B6778',
                      }}
                    >
                      <span>
                        KV {t.cachedTokens}/{t.promptTokens} ({t.cacheHitPct}%)
                      </span>
                      <span>
                        R:{t.reasoningTokens} / A:{answerTokens}
                      </span>
                      <span>${t.estimatedCostUsd.toFixed(5)}</span>
                    </div>
                  </div>
                );
              })}
            </div>
          )}

          {completedTurns.length > 0 && (
            <div
              className="mono"
              style={{
                borderTop: '1px solid #1F2733',
                paddingTop: 7,
                display: 'flex',
                justifyContent: 'space-between',
                fontSize: 10.5,
                color: '#8B98A9',
              }}
            >
              <span>Run Cost: ${totalActualCost.toFixed(5)}</span>
              <span style={{ color: '#12B76A' }}>
                Opus Ref: ${totalBaselineCost.toFixed(4)}
              </span>
            </div>
          )}
        </div>

        {/* Open-Weight Compliance Certificate */}
        <div
          className="card"
          style={{
            borderColor: hasClosedWeight ? '#F04438' : 'rgba(18, 183, 106, 0.35)',
            background: hasClosedWeight ? 'rgba(240, 68, 56, 0.08)' : 'rgba(18, 183, 106, 0.06)',
            display: 'flex',
            flexDirection: 'column',
            gap: 4,
          }}
        >
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="label-xs" style={{ color: hasClosedWeight ? '#FDA29B' : '#6CE9A6' }}>
              Open-Weight Compliance
            </span>
            <span className="mono" style={{ fontSize: 10, color: '#8B98A9' }}>
              {selfHealUsed ? '1× Self-Heal' : '0 Self-Heal'}
            </span>
          </div>
          <div style={{ fontSize: 11, color: '#C5CFDC', lineHeight: 1.4 }}>
            {hasClosedWeight
              ? 'Closed-weight route blocked by client-side SSE circuit breaker.'
              : 'Every SSE chunk verified against closed-model regex (claude-/gpt-/o1/o3/o4/chatgpt-/bedrock/). Per-model KV cache metrics reported without cross-model claims.'}
          </div>
        </div>
      </div>
    </section>
  );
}
