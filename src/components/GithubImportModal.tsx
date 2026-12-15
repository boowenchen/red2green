import { useEffect, useId, useRef, useState } from 'react';
import { FolderGit2, X } from 'lucide-react';
import { fetchGithubRawCode, normalizeGithubRawUrl } from '../core/githubRaw';

interface GithubImportModalProps {
  open: boolean;
  onClose: () => void;
  onImported: (code: string, filename: string, resolvedUrl: string) => void;
}

export function GithubImportModal({ open, onClose, onImported }: GithubImportModalProps) {
  const titleId = useId();
  const dialogRef = useRef<HTMLDialogElement | null>(null);
  const [urlInput, setUrlInput] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    if (open && !dialog.open) dialog.showModal();
    else if (!open && dialog.open) dialog.close();
  }, [open]);

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog) return;
    const handleClose = () => {
      dialog.returnValue = '';
      onClose();
    };
    dialog.addEventListener('close', handleClose);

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

  const previewNorm = urlInput.trim() ? normalizeGithubRawUrl(urlInput) : null;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setLoading(true);
    setError(null);
    const res = await fetchGithubRawCode(urlInput);
    setLoading(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    onImported(res.code, res.filename, res.resolvedUrl);
    dialogRef.current?.close();
  };

  return (
    <dialog
      ref={dialogRef}
      className="r2g-dialog r2g-modal"
      aria-labelledby={titleId}
      {...({ closedby: 'any' } as Record<string, string>)}
    >
      <div className="panel-header" style={{ height: 44, padding: '0 14px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          <FolderGit2 size={15} color="#F59E0B" />
          <h2 id={titleId} style={{ margin: 0, fontSize: 13.5, fontWeight: 700 }}>
            Import JS/TS File from GitHub Raw
          </h2>
        </div>
        <button
          type="button"
          className="btn"
          aria-label="Close GitHub import modal"
          onClick={() => dialogRef.current?.close()}
        >
          <X size={14} />
        </button>
      </div>

      <form
        onSubmit={handleSubmit}
        style={{ padding: 14, display: 'flex', flexDirection: 'column', gap: 10 }}
      >
        <p style={{ margin: 0, fontSize: 12, color: '#8B98A9', lineHeight: 1.45 }}>
          Paste any <span className="mono">github.com/.../blob/...</span> or{' '}
          <span className="mono">raw.githubusercontent.com/...</span> JS/TS file URL. Fetched via
          SSRF-locked <span className="mono">/api/github-raw</span> (max 100 KB, redirects blocked).
        </p>

        <input
          type="url"
          className="text-input"
          placeholder="https://github.com/owner/repo/blob/main/src/utils.ts"
          value={urlInput}
          onChange={(e) => {
            setUrlInput(e.target.value);
            setError(null);
          }}
          autoFocus
        />

        {previewNorm && previewNorm.ok && (
          <div
            className="mono"
            style={{
              fontSize: 10.5,
              color: '#6CE9A6',
              background: 'rgba(18, 183, 106, 0.08)',
              border: '1px solid rgba(18, 183, 106, 0.25)',
              borderRadius: 4,
              padding: '6px 8px',
              wordBreak: 'break-all',
            }}
          >
            Normalized Raw: {previewNorm.url}
          </div>
        )}

        {error && (
          <div
            className="mono"
            style={{
              fontSize: 11,
              color: '#FDA29B',
              background: 'rgba(240, 68, 56, 0.10)',
              border: '1px solid rgba(240, 68, 56, 0.35)',
              borderRadius: 4,
              padding: '6px 8px',
            }}
          >
            {error}
          </div>
        )}

        <div style={{ display: 'flex', justifyContent: 'flex-end', gap: 8, marginTop: 4 }}>
          <button
            type="button"
            className="btn"
            onClick={() => dialogRef.current?.close()}
          >
            Cancel
          </button>
          <button type="submit" className="btn btn-primary" disabled={loading || !urlInput.trim()}>
            {loading ? 'Fetching…' : 'Import to Workbench'}
          </button>
        </div>
      </form>
    </dialog>
  );
}
