import { describe, it, expect, beforeEach } from 'vitest';
import type Anthropic from '@anthropic-ai/sdk';
import { recordUsage, getCostSummary, resetUsage } from './cost.js';

const usage = (overrides: Partial<Anthropic.Usage> = {}): Anthropic.Usage =>
  ({
    input_tokens: 1_000_000,
    output_tokens: 1_000_000,
    cache_read_input_tokens: 0,
    cache_creation_input_tokens: 0,
    ...overrides,
  }) as Anthropic.Usage;

describe('cost tracking', () => {
  beforeEach(() => resetUsage());

  it('returns an empty summary before any calls', () => {
    expect(getCostSummary()).toBe('');
  });

  it('prices opus input and output tokens', () => {
    recordUsage('claude-opus-5-5', usage());
    // 1M input at $4 + 1M output at $20
    expect(getCostSummary()).toContain('$24.0000');
  });

  it('prices claude-opus-5 at its own rate, not as claude-opus-5-5', () => {
    recordUsage('claude-opus-5', usage());
    // 1M input at $5 + 1M output at $25
    expect(getCostSummary()).toContain('$30.0000');
  });

  it('matches the longest model ID, not a shorter prefix', () => {
    recordUsage('claude-sonnet-5-5', usage({ cache_read_input_tokens: 1_000_000 }));
    // $2 + $10 + 1M cache-read at sonnet-5-5's $0.10 (sonnet-5 would be $0.20)
    expect(getCostSummary()).toContain('$12.1000');
  });

  it('prices cache reads at the model rate and writes at 1.25x input', () => {
    recordUsage(
      'claude-opus-5-5',
      usage({
        input_tokens: 0,
        output_tokens: 0,
        cache_read_input_tokens: 1_000_000,
        cache_creation_input_tokens: 1_000_000,
      })
    );
    // 1M cache-read at $0.20 + 1M cache-write at $5.00
    expect(getCostSummary()).toContain('$5.2000');
    expect(getCostSummary()).toContain('1,000,000 cached');
  });

  it('accumulates across calls', () => {
    recordUsage('claude-haiku-5-5', usage()); // 1M-token prompt: $0.50 + $2.50
    recordUsage('claude-haiku-5-5', usage()); // again
    expect(getCostSummary()).toContain('2 calls');
    expect(getCostSummary()).toContain('$6.0000');
  });

  it('prices haiku 5.5 prompts up to 100K tokens at the lower rate card', () => {
    recordUsage('claude-haiku-5-5', usage({ input_tokens: 100_000, output_tokens: 10_000 }));
    // 100K at $0.10 + 10K at $0.50
    expect(getCostSummary()).toContain('$0.0150');
  });

  it('prices haiku 5.5 prompts above 100K tokens, cache included, at the higher rate card', () => {
    recordUsage(
      'claude-haiku-5-5',
      usage({ input_tokens: 20_000, output_tokens: 10_000, cache_read_input_tokens: 100_000 })
    );
    // 20K at $0.50 + 10K at $2.50 + 100K cache read at $0.05
    expect(getCostSummary()).toContain('$0.0400');
  });

  it('reports unknown cost for unrecognized models', () => {
    recordUsage('some-future-model', usage());
    expect(getCostSummary()).toContain('unknown');
  });
});
