import { describe, expect, it } from 'vitest';
import { assertOpenWeightModel, isClosedWeightModel } from '../src/core/openWeightGuard';
import { parseFireworksSseStream } from '../src/core/sseParser';
import { extractAdversarialTests, extractStructuredPatch } from '../src/core/jsonExtractor';

function streamFromLines(lines: string[]): ReadableStream<Uint8Array> {
  const enc = new TextEncoder();
  return new ReadableStream({
    start(controller) {
      for (const l of lines) {
        controller.enqueue(enc.encode(l + '\n'));
      }
      controller.close();
    },
  });
}

describe('Open-Weight Circuit Breaker & SSE Parser', () => {
  it('blocks closed-weight models while permitting open-weight models including gpt-oss', () => {
    // Must allow
    expect(isClosedWeightModel('accounts/fireworks/models/deepseek-v4p1-flash-1017-ultrafast')).toBe(false);
    expect(isClosedWeightModel('glm-5p3')).toBe(false);
    expect(isClosedWeightModel('kimi-k3')).toBe(false);
    expect(isClosedWeightModel('accounts/fireworks/models/gpt-oss-120b')).toBe(false);
    expect(isClosedWeightModel('auto')).toBe(false);

    // Must block
    expect(isClosedWeightModel('anthropic/claude-opus-5-5')).toBe(true);
    expect(isClosedWeightModel('claude-3-7-sonnet')).toBe(true);
    expect(isClosedWeightModel('openai/gpt-5')).toBe(true);
    expect(isClosedWeightModel('gpt-4o')).toBe(true);
    expect(isClosedWeightModel('o3')).toBe(true);
    expect(isClosedWeightModel('o4-mini')).toBe(true);
    expect(isClosedWeightModel('o1-preview')).toBe(true);
    expect(isClosedWeightModel('chatgpt-4o-latest')).toBe(true);
    expect(isClosedWeightModel('bedrock/anthropic.claude')).toBe(true);

    const check = assertOpenWeightModel('anthropic/claude-sonnet-4-5');
    expect(check.ok).toBe(false);
    expect(check.reason).toContain('NON-OPEN-WEIGHT ROUTE DETECTED');
  });

  it('tracks reasoning_content separately for TTFT vs TTFA and captures trailing choices:[] usage chunk', async () => {
    let clock = 1000;
    const body = streamFromLines([
      'data: {"model":"accounts/fireworks/models/deepseek-v4p1-flash-1017-ultrafast","choices":[{"delta":{"reasoning_content":"Thinking..."}}]}',
      'data: {"model":"accounts/fireworks/models/deepseek-v4p1-flash-1017-ultrafast","choices":[{"delta":{"content":"{\\"ok\\":true}"}}]}',
      'data: {"model":"accounts/fireworks/models/deepseek-v4p1-flash-1017-ultrafast","choices":[{"delta":{},"finish_reason":"stop"}]}',
      'data: {"model":"accounts/fireworks/models/deepseek-v4p1-flash-1017-ultrafast","choices":[],"usage":{"prompt_tokens":800,"completion_tokens":200,"prompt_tokens_details":{"cached_tokens":600},"completion_tokens_details":{"reasoning_tokens":120}}}',
      'data: [DONE]',
    ]);

    const res = await parseFireworksSseStream(body, {
      tRequestStart: 900,
      now: () => {
        clock += 50;
        return clock;
      },
    });

    expect(res.circuitBroken).toBe(false);
    expect(res.servedModel).toBe('deepseek-v4p1-flash-1017-ultrafast');
    expect(res.reasoning).toBe('Thinking...');
    expect(res.content).toBe('{"ok":true}');
    expect(res.ttftMs).toBeLessThan(res.ttfaMs);
    expect(res.promptTokens).toBe(800);
    expect(res.cachedTokens).toBe(600);
    expect(res.completionTokens).toBe(200);
    expect(res.reasoningTokens).toBe(120);
    expect(res.tps).toBeGreaterThan(0);
  });

  it('trips circuit breaker immediately when SSE chunk reports a closed-weight model', async () => {
    const body = streamFromLines([
      'data: {"model":"anthropic/claude-opus-5-5","choices":[{"delta":{"content":"hi"}}]}',
      'data: [DONE]',
    ]);
    const res = await parseFireworksSseStream(body, { tRequestStart: 0 });
    expect(res.circuitBroken).toBe(true);
    expect(res.circuitBreakerReason).toContain('NON-OPEN-WEIGHT ROUTE DETECTED');
  });

  it('strips <think> tags and salvages valid test objects from partially truncated JSON', () => {
    const raw = `<think>Let me think...</think>\n\`\`\`json\n{"tests":[{"id":"t1","probe":"EDGE","name":"Zero qty","rationale":"check","testCode":"expect(1).toBe(1);"},{"id":"t2","probe":"SECURITY","name":"Broken`;
    const tests = extractAdversarialTests(raw, 'EDGE', 'w0');
    expect(tests).toHaveLength(1);
    expect(tests[0].id).toBe('t1');

    const patch = extractStructuredPatch(
      `<think>ok</think>{"rootCause":"fix","strategy":"full_rewrite","patchedCode":"export const f = () => 1;","fixedBehaviors":["fixed"]}`
    );
    expect(patch?.strategy).toBe('full_rewrite');
    expect(patch?.patchedCode).toContain('export const f');
  });
});
