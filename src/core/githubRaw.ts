/**
 * Converts a GitHub blob URL (`https://github.com/{o}/{r}/blob/{ref}/{path}`)
 * into a canonical `raw.githubusercontent.com` URL and validates its structure.
 */
export function normalizeGithubRawUrl(input: string): { ok: true; url: string; filename: string } | { ok: false; error: string } {
  const trimmed = input.trim();
  if (!trimmed) {
    return { ok: false, error: 'Please enter a GitHub file URL.' };
  }

  let parsed: URL;
  try {
    parsed = new URL(trimmed);
  } catch {
    return { ok: false, error: 'Invalid URL format.' };
  }

  if (parsed.protocol !== 'https:') {
    return { ok: false, error: 'Only HTTPS URLs are permitted.' };
  }

  let rawUrl = parsed;
  if (parsed.hostname === 'github.com') {
    const segments = parsed.pathname.split('/').filter(Boolean);
    if (segments.length < 5 || segments[2] !== 'blob') {
      return {
        ok: false,
        error: 'GitHub URL must point to a file blob (`https://github.com/owner/repo/blob/ref/path.ts`).',
      };
    }
    const [owner, repo, , ref, ...rest] = segments;
    rawUrl = new URL(`https://raw.githubusercontent.com/${owner}/${repo}/${ref}/${rest.join('/')}`);
  } else if (parsed.hostname !== 'raw.githubusercontent.com') {
    return {
      ok: false,
      error: 'Only `github.com/.../blob/...` or `raw.githubusercontent.com/...` URLs are allowed.',
    };
  }

  if (rawUrl.port || rawUrl.username || rawUrl.password || rawUrl.search || rawUrl.hash) {
    return { ok: false, error: 'URL must not include credentials, ports, query strings, or fragments.' };
  }

  const segments = rawUrl.pathname.split('/').filter(Boolean);
  if (segments.length < 4) {
    return { ok: false, error: 'Raw GitHub path must contain owner, repo, ref, and file path.' };
  }

  for (const seg of segments) {
    let decoded: string;
    try {
      decoded = decodeURIComponent(seg);
    } catch {
      return { ok: false, error: 'Malformed URL encoding in path segment.' };
    }
    if (!decoded || decoded === '.' || decoded === '..' || decoded.includes('/') || decoded.includes('\\')) {
      return { ok: false, error: 'Path traversal segments are forbidden.' };
    }
  }

  const filename = segments[segments.length - 1];
  if (!/\.(ts|tsx|js|jsx|mjs|cjs)$/i.test(filename)) {
    return { ok: false, error: 'Only JS/TS source files (.ts, .tsx, .js, .jsx, .mjs, .cjs) are supported.' };
  }

  return { ok: true, url: rawUrl.toString(), filename };
}

export async function fetchGithubRawCode(inputUrl: string): Promise<{
  ok: true;
  code: string;
  filename: string;
  resolvedUrl: string;
} | { ok: false; error: string }> {
  const normalized = normalizeGithubRawUrl(inputUrl);
  if (!normalized.ok) return normalized;

  try {
    const resp = await fetch(`/api/github-raw?url=${encodeURIComponent(normalized.url)}`);
    if (!resp.ok) {
      const text = await resp.text().catch(() => '');
      return {
        ok: false,
        error: `GitHub Raw proxy returned HTTP ${resp.status}: ${text.slice(0, 180)}`,
      };
    }
    const code = await resp.text();
    return {
      ok: true,
      code,
      filename: normalized.filename,
      resolvedUrl: normalized.url,
    };
  } catch (err) {
    return {
      ok: false,
      error: `Failed to fetch via /api/github-raw: ${err instanceof Error ? err.message : String(err)}`,
    };
  }
}
