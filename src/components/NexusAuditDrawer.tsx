import { useEffect, useId, useRef, useState } from 'react';
import { KeyRound, RefreshCw, ShieldCheck, Trash2, X } from 'lucide-react';
import type {
  BuildProofSnapshot,
  FireworksRegion,
  ParsedSavingsLedger,
  TurnTelemetry,
} from '../types/red2green';
import {
  buildEstimatedLedgerFromTurns,
  lookupNexusAccountId,
  queryOfficialNexusSavings,
} from '../core/savings';
import { CLOSED_MODEL_REGEX } from '../core/openWeightGuard';

interface NexusAuditDrawerProps {
  open: boolean;
  onClose: () => void;
  apiKey: string;
  region: FireworksRegion;
  onSaveKeyAndRegion: (key: string, region: FireworksRegion) => void;
  onWipeKey: () => void;
  currentRunTurns: TurnTelemetry[];
  buildProof: BuildProofSnapshot;
}

export function NexusAuditDrawer({
  open,
  onClose,
  apiKey,
  region,
  onSaveKeyAndRegion,
  onWipeKey,
  currentRunTurns,
  buildProof,
}: NexusAuditDrawerProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [draftKey, setDraftKey] = useState(apiKey);
  const [draftRegion, setDraftRegion] = useState<FireworksRegion>(region);
  const [accountId, setAccountId] = useState('');
  const [baseline, setBaseline] = useState<'claude-opus-5-5' | 'gpt-6-sol'>('claude-opus-5-5');
  const [savingsLoading, setSavingsLoading] = useState(false);
  const [savingsError, setSavingsError] = useState<string | null>(null);
  const [officialLedger, setOfficialLedger] = useState<ParsedSavingsLedger | null>(null);

  useEffect(() => {
    setDraftKey(apiKey);
    setDraftRegion(region);
  }, [apiKey, region]);

  // Native <dialog> open/close lifecycle + closedby="any" Safari fallback (modern-web-guidance)
  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    if (open && !dialog.open) {
      dialog.showModal();
    } else if (!open && dialog.open) {
      dialog.close();
    }
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;

    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);

    // Light-dismiss fallback only where HTMLDialogElement.prototype.closedBy is unsupported
    let cleanupFallback: (() => void) | undefined;
    if (!('closedBy' in HTMLDialogElement.prototype)) {
      const outside = (e: PointerEvent) => {
        const r = dialog.getBoundingClientRect();
        return e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom;
      };
      let pressedOutside = false;
      const onDown = (e: PointerEvent) => {
        pressedOutside = outside(e);
      };
      const onUp = (e: PointerEvent) => {
        if (pressedOutside && outside(e)) dialog.close();
      };
      dialog.addEventListener('pointerdown', onDown);
      dialog.addEventListener('pointerup', onUp);
      cleanupFallback = () => {
        dialog.removeEventListener('pointerdown', onDown);
        dialog.removeEventListener('pointerup', onUp);
      };
    }

    return () => {
      dialog.removeEventListener('close', handleClose);
      cleanupFallback?.();
    };
  }, [onClose]);

  const turnLedger = buildEstimatedLedgerFromTurns(currentRunTurns);
  const activeLedger = officialLedger ?? turnLedger;

  const handleFetchSavings = async () => {
    const keyToUse = draftKey.trim() || apiKey.trim();
    if (!keyToUse) {
      setSavingsError('Enter a Fireworks Nexus API key first to query the official Usage Savings API.');
      return;
    }
    setSavingsLoading(true);
    setSavingsError(null);

    try {
      let resolvedAccount = accountId.trim();
      if (!resolvedAccount) {
        const lookup = await lookupNexusAccountId(keyToUse);
        if (!lookup.ok || !lookup.accountId) {
          setSavingsError(lookup.error || 'Account lookup failed.');
          setSavingsLoading(false);
          return;
        }
        resolvedAccount = lookup.accountId;
        setAccountId(resolvedAccount);
      }

      const res = await queryOfficialNexusSavings({
        apiKey: keyToUse,
        accountId: resolvedAccount,
        days: 7,
        baseline,
      });
      if (!res.ok || !res.ledger) {
        setSavingsError(res.error || 'Unable to fetch official usage savings.');
        setOfficialLedger(null);
      } else {
        setOfficialLedger(res.ledger);
      }
    } catch (err) {
      setSavingsError(err instanceof Error ? err.message : String(err));
    } finally {
      setSavingsLoading(false);
    }
  };

  return (
    <dialog
      ref={dialogRef}
      className="r2g-dialog r2g-drawer"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div
        className="panel-header"
        style={{ height: 48, padding: '0 16px', borderBottom: '1px solid #2C3747' }}
      >
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <ShieldCheck size={16} color="#12B76A" />
          <h2 id={titleId} style={{ margin: 0, fontSize: 14, fontWeight: 700 }}>
            Fireworks Nexus Audit &amp; BYOK Settings
          </h2>
        </div>
        <button
          type="button"
          className="btn"
          aria-label="Close Nexus Audit drawer"
          onClick={() => dialogRef.current?.close()}
        >
          <X size={14} />
        </button>
      </div>

      <div
        className="scroller"
        style={{
          flex: 1,
          overflow: 'auto',
          padding: 16,
          display: 'flex',
          flexDirection: 'column',
          gap: 14,
        }}
      >
        {/* Section 1: BYOK Live Mode */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="label-xs" style={{ display: 'flex', alignItems: 'center', gap: 5 }}>
              <KeyRound size={12} color="#F59E0B" /> BYOK Live Nexus Mode
            </span>
            <span className={`badge ${apiKey ? 'badge-green' : 'badge-neutral'}`}>
              {apiKey ? 'KEY LOADED (SESSION)' : 'TRACE / LOCAL MODE'}
            </span>
          </div>

          <p style={{ margin: 0, fontSize: 12, color: '#8B98A9', lineHeight: 1.45 }}>
            Your Nexus key is held only in React memory &amp; <span className="mono">sessionStorage</span>{' '}
            (never <span className="mono">localStorage</span>, never logged on Edge). Cloudflare Pages
            Functions perform zero-copy pass-through with <span className="mono">model: &quot;auto&quot;</span>.
          </p>

          <div style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
            <label className="label-xs" htmlFor="r2g-nexus-key">
              Fireworks Nexus API Key
            </label>
            <input
              id="r2g-nexus-key"
              type="password"
              autoComplete="off"
              spellCheck={false}
              className="text-input"
              placeholder="Enter your Fireworks Nexus API key"
              value={draftKey}
              onChange={(e) => setDraftKey(e.target.value)}
            />
          </div>

          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 10 }}>
            <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
              <span className="label-xs">Inference Region</span>
              <select
                aria-label="Fireworks inference region"
                className="select-input"
                value={draftRegion}
                onChange={(e) => setDraftRegion(e.target.value as FireworksRegion)}
              >
                <option value="global">Global (api.fireworks.ai)</option>
                <option value="us">US Residency (us.api.fireworks.ai)</option>
              </select>
            </div>

            <div style={{ display: 'flex', gap: 6 }}>
              {apiKey && (
                <button
                  type="button"
                  className="btn btn-danger"
                  onClick={() => {
                    setDraftKey('');
                    setOfficialLedger(null);
                    onWipeKey();
                  }}
                >
                  <Trash2 size={12} /> Wipe Key
                </button>
              )}
              <button
                type="button"
                className="btn btn-primary"
                onClick={() => onSaveKeyAndRegion(draftKey.trim(), draftRegion)}
              >
                Apply Settings
              </button>
            </div>
          </div>
        </div>

        {/* Section 2: Official Usage Savings API & Build-Time Ledger */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 10 }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span className="label-xs">Build-Time × Runtime Savings Ledger</span>
            <span className="badge badge-amber">
              {officialLedger ? 'OFFICIAL API' : 'ESTIMATED / SNAPSHOT'}
            </span>
          </div>

          <div style={{ display: 'flex', gap: 6, flexWrap: 'wrap' }}>
            <input
              type="text"
              className="text-input"
              style={{ flex: 1, minWidth: 160 }}
              placeholder="Account ID (auto-lookup via /v1/accounts)"
              value={accountId}
              onChange={(e) => setAccountId(e.target.value)}
            />
            <select
              aria-label="Comparison baseline model"
              className="select-input"
              value={baseline}
              onChange={(e) => setBaseline(e.target.value as 'claude-opus-5-5' | 'gpt-6-sol')}
            >
              <option value="claude-opus-5-5">vs Claude Opus 5.5</option>
              <option value="gpt-6-sol">vs GPT-6 Sol</option>
            </select>
            <button
              type="button"
              className="btn"
              disabled={savingsLoading}
              onClick={handleFetchSavings}
            >
              <RefreshCw size={12} />
              {savingsLoading ? 'Querying…' : 'Query Savings API'}
            </button>
          </div>

          {savingsError && (
            <div
              className="mono"
              style={{
                fontSize: 11,
                padding: '7px 9px',
                background: 'rgba(245, 158, 11, 0.10)',
                border: '1px solid rgba(245, 158, 11, 0.35)',
                borderRadius: 4,
                color: '#FCD34D',
              }}
            >
              {savingsError}
            </div>
          )}

          {/* Active Runtime / Official Savings Table */}
          {activeLedger.rows.length > 0 && (
            <div
              style={{
                background: '#07090C',
                border: '1px solid #1F2733',
                borderRadius: 4,
                padding: 10,
                display: 'flex',
                flexDirection: 'column',
                gap: 6,
              }}
            >
              <div style={{ display: 'flex', justifyContent: 'space-between', fontSize: 11 }}>
                <span className="label-xs">
                  {officialLedger ? 'Official Fireworks Savings (7d)' : 'Current Run Estimate'}
                </span>
                <span className="mono" style={{ color: '#12B76A', fontWeight: 700 }}>
                  Saved ${activeLedger.total.estimatedSavingsUsd.toFixed(5)} (
                  {activeLedger.total.savingsPct !== null ? `${activeLedger.total.savingsPct}%` : 'N/A'})
                </span>
              </div>
              {activeLedger.rows.map((r) => (
                <div
                  key={r.model}
                  className="mono"
                  style={{
                    display: 'flex',
                    justifyContent: 'space-between',
                    fontSize: 10.5,
                    color: '#8B98A9',
                    borderTop: '1px solid #151B24',
                    paddingTop: 5,
                  }}
                >
                  <span style={{ color: '#F3F6FA' }}>{r.model}</span>
                  <span>
                    KV {r.cacheHitPct !== null ? `${r.cacheHitPct}%` : 'N/A'} · Actual $
                    {r.actualCostUsd.toFixed(5)}
                  </span>
                </div>
              ))}
            </div>
          )}

          {/* Sanitized Build-Time Proof Snapshot */}
          <div
            style={{
              background: '#0A0D12',
              border: '1px solid #1F2733',
              borderRadius: 4,
              padding: 10,
              display: 'flex',
              flexDirection: 'column',
              gap: 6,
            }}
          >
            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
              <span className="label-xs">Buildathon Sanitized Proof Snapshot</span>
              <span className="badge badge-green">
                {buildProof.closedModelTurns} CLOSED TURNS
              </span>
            </div>
            <div
              className="mono"
              style={{
                display: 'grid',
                gridTemplateColumns: 'repeat(2, minmax(0, 1fr))',
                gap: 6,
                fontSize: 11,
                color: '#C5CFDC',
              }}
            >
              <div>Open-Weight Turns: {buildProof.openWeightTurns}</div>
              <div>Prompt Tokens: {buildProof.totalPromptTokens.toLocaleString()}</div>
              <div>Cached Input: {buildProof.totalCachedTokens.toLocaleString()}</div>
              <div>Output Tokens: {buildProof.totalCompletionTokens.toLocaleString()}</div>
              <div>Est. Cost: ${buildProof.totalEstimatedCostUsd.toFixed(5)}</div>
              <div style={{ color: '#12B76A' }}>
                Est. Saved: ${buildProof.totalEstimatedSavingsUsd.toFixed(4)}
              </div>
            </div>
            <div className="mono" style={{ fontSize: 10, color: '#5B6778' }}>
              Served Models: {buildProof.servedModels.join(', ') || 'deepseek-v4p1-flash'}
            </div>
            <div style={{ fontSize: 11, color: '#8B98A9', lineHeight: 1.4 }}>
              {buildProof.disclosure}
            </div>
          </div>
        </div>

        {/* Section 3: Security & Honesty Boundaries */}
        <div className="card" style={{ display: 'flex', flexDirection: 'column', gap: 6 }}>
          <span className="label-xs">Circuit Breaker &amp; Sandbox Disclosure (Rules §8)</span>
          <div className="mono" style={{ fontSize: 10.5, color: '#8B98A9', wordBreak: 'break-all' }}>
            Closed-Model Regex: {CLOSED_MODEL_REGEX.toString()}
          </div>
          <ul
            style={{
              margin: 0,
              paddingLeft: 16,
              fontSize: 11.5,
              color: '#8B98A9',
              lineHeight: 1.5,
            }}
          >
            <li>
              <strong>Measured vs Estimated:</strong> Live stream latency &amp; captured trace
              metrics are measured directly from Fireworks Nexus responses. The 65 tok/s reference
              track is an explicit mathematical throughput estimate, not a concurrent run.
            </li>
            <li>
              <strong>3-Layer Sandbox Boundaries:</strong> Runs each test inside its own disposable
              Blob Worker inside a Null-Origin CSP iframe (with Cross-Site OOPIF fallback). Browsers
              cannot enforce OS memory cgroups on Web Workers; massive dense allocations are blocked
              statically via Acorn AST pre-flight.
            </li>
          </ul>
        </div>
      </div>
    </dialog>
  );
}
