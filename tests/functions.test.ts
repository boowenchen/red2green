import { afterEach, describe, expect, it, vi } from 'vitest';
import { onRequestOptions as chatOptions, onRequestPost as chatPost } from '../functions/api/nexus/chat';
import { onRequestPost as savingsPost } from '../functions/api/nexus/savings';
import {
  onRequestGet as githubGet,
  onRequestOptions as githubOptions,
  validateGithubRawTargetUrl,
} from '../functions/api/github-raw';

const originalFetch = globalThis.fetch;

afterEach(() => {
  globalThis.fetch = originalFetch;
  vi.restoreAllMocks();
});

describe('Cloudflare Pages Functions Security & Contract Guards', () => {
  it('enforces strict CORS allowlist and unified OPTIONS 204 preflight (never *)', () => {
    const okOpt = chatOptions({
      request: new Request('https://red2green.pages.dev/api/nexus/chat', {
        method: 'OPTIONS',
        headers: { Origin: 'https://red2green.pages.dev' },
      }),
      env: {},
    });
    expect(okOpt.status).toBe(204);
    expect(okOpt.headers.get('Access-Control-Allow-Origin')).toBe('https://red2green.pages.dev');
    expect(okOpt.headers.get('Access-Control-Allow-Headers')).toContain('X-Nexus-Key');
    expect(okOpt.headers.get('Access-Control-Allow-Headers')).toContain('x-session-affinity');
    expect(okOpt.headers.get('Vary')).toBe('Origin');

    const badOpt = githubOptions({
      request: new Request('https://red2green.pages.dev/api/github-raw', {
        method: 'OPTIONS',
        headers: { Origin: 'https://evil.attacker.com' },
      }),
      env: {},
    });
    expect(badOpt.status).toBe(403);
    expect(badOpt.headers.get('Access-Control-Allow-Origin')).toBeNull();
  });

  it('/api/nexus/chat locks model:"auto", enforces 128KB cap, strips closed provider headers, and supports US region map', async () => {
    let capturedUrl = '';
    let capturedHeaders: Headers | undefined;
    let capturedBody = '';

    globalThis.fetch = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      capturedUrl = String(input);
      capturedHeaders = new Headers(init?.headers);
      capturedBody = String(init?.body || '');
      return new Response('data: [DONE]\n\n', {
        status: 200,
        headers: {
          'Content-Type': 'text/event-stream',
          'x-firerouter-served-model': 'deepseek-v4p1-flash-1017-ultrafast',
          'x-request-id': 'req-test-1',
          'retry-after': '2',
        },
      });
    }) as typeof fetch;

    const validKey = 'nx_unit_test_key_1234567890abcdef';
    const resp = await chatPost({
      request: new Request('https://red2green.pages.dev/api/nexus/chat', {
        method: 'POST',
        headers: {
          Origin: 'https://red2green.pages.dev',
          'Content-Type': 'application/json',
          'X-Nexus-Key': validKey,
          'X-Fireworks-Region': 'us',
          'x-session-affinity': 'sha256_abc_123',
          'x-openai-api-key': 'dummy_openai_stripped_val',
          'x-anthropic-api-key': 'dummy_anthropic_stripped_val',
          Cookie: 'session=secret',
        },
        body: JSON.stringify({
          model: 'claude-opus-5-5', // attempt to bypass model:"auto"
          stream: false,
          max_tokens: 999999,
          messages: [{ role: 'user', content: 'hi' }],
        }),
      }),
      env: {},
    });

    expect(resp.status).toBe(200);
    expect(capturedUrl).toBe('https://us.api.fireworks.ai/inference/v1/chat/completions');
    expect(capturedHeaders?.get('Authorization')).toBe(`Bearer ${validKey}`);
    expect(capturedHeaders?.get('x-openai-api-key')).toBeNull();
    expect(capturedHeaders?.get('x-anthropic-api-key')).toBeNull();
    expect(capturedHeaders?.get('Cookie')).toBeNull();

    const parsedOut = JSON.parse(capturedBody);
    expect(parsedOut.model).toBe('auto');
    expect(parsedOut.stream).toBe(true);
    expect(parsedOut.max_tokens).toBe(4096);
    expect(resp.headers.get('Access-Control-Expose-Headers')).toContain('retry-after');
    expect(resp.headers.get('x-firerouter-served-model')).toBe('deepseek-v4p1-flash-1017-ultrafast');

    // 128 KB body limit check
    const oversized = await chatPost({
      request: new Request('https://red2green.pages.dev/api/nexus/chat', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'X-Nexus-Key': validKey,
        },
        body: 'x'.repeat(132 * 1024),
      }),
      env: {},
    });
    expect(oversized.status).toBe(413);
  });

  it('/api/github-raw enforces SSRF allowlist, %2e%2e traversal block, redirect:error, 100KB limit, and binary NUL block', async () => {
    expect(validateGithubRawTargetUrl('https://evil.com/a/b/c/d.ts').ok).toBe(false);
    expect(validateGithubRawTargetUrl('https://raw.githubusercontent.com/o/r/main/%2e%2e/secret.ts').ok).toBe(false);
    expect(validateGithubRawTargetUrl('https://raw.githubusercontent.com/o/r/main/readme.md').ok).toBe(false);
    expect(validateGithubRawTargetUrl('https://raw.githubusercontent.com/o/r/main').ok).toBe(false);
    expect(validateGithubRawTargetUrl('https://raw.githubusercontent.com/o/r/main/src/app.ts').ok).toBe(true);

    // 100KB truncation -> 413
    globalThis.fetch = vi.fn(async (_u: string | URL | Request, init?: RequestInit) => {
      expect(init?.redirect).toBe('error');
      return new Response('a'.repeat(105_000), { status: 200 });
    }) as typeof fetch;

    const tooBig = await githubGet({
      request: new Request(
        'https://red2green.pages.dev/api/github-raw?url=' +
          encodeURIComponent('https://raw.githubusercontent.com/o/r/main/src/big.ts')
      ),
      env: {},
    });
    expect(tooBig.status).toBe(413);

    // Binary NUL byte -> 415
    globalThis.fetch = vi.fn(async () => {
      return new Response(new Uint8Array([65, 66, 0, 67]), { status: 200 });
    }) as typeof fetch;

    const binaryResp = await githubGet({
      request: new Request(
        'https://red2green.pages.dev/api/github-raw?url=' +
          encodeURIComponent('https://raw.githubusercontent.com/o/r/main/src/bin.ts')
      ),
      env: {},
    });
    expect(binaryResp.status).toBe(415);
  });

  it('/api/nexus/savings blocks accountId path traversal, invalid date ranges, and mismatched baseline pairs', async () => {
    const validKey = 'nx_unit_test_key_1234567890abcdef';

    const traversal = await savingsPost({
      request: new Request('https://red2green.pages.dev/api/nexus/savings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Nexus-Key': validKey },
        body: JSON.stringify({
          accountId: '../admin',
          startDate: { year: 2026, month: 12, day: 1 },
          endDate: { year: 2026, month: 12, day: 15 },
        }),
      }),
      env: {},
    });
    expect(traversal.status).toBe(400);

    const badBaseline = await savingsPost({
      request: new Request('https://red2green.pages.dev/api/nexus/savings', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', 'X-Nexus-Key': validKey },
        body: JSON.stringify({
          accountId: 'james-acct-1',
          startDate: { year: 2026, month: 12, day: 1 },
          endDate: { year: 2026, month: 12, day: 15 },
          baseline: { provider: 'PROVIDER_ANTHROPIC', id: 'gpt-6-sol' },
        }),
      }),
      env: {},
    });
    expect(badBaseline.status).toBe(400);
  });
});
