import type Anthropic from '@anthropic-ai/sdk';

// USD per million tokens. Cache write (5m TTL) = 1.25x input. Cache read differs by model.
// Matched by prefix in insertion order, so list longer IDs (claude-sonnet-5-5) before their
// prefixes (claude-sonnet-5).
// Haiku 5.5 has two rate cards: a prompt (input + cache read + cache write tokens) above 100K
// tokens is billed at `longContext` rates. Its cache reads are 0.1x input on both cards.
// shortcut: Opus 5 and Sonnet 5 cache reads are also assumed at 0.1x input (not in the price list).
type Rates = { input: number; output: number; cacheRead: number };
const LONG_CONTEXT_THRESHOLD = 100_000;
const PRICING: Record<string, Rates & { longContext?: Rates }> = {
  'claude-opus-5-5': { input: 4, output: 20, cacheRead: 0.2 },
  'claude-sonnet-5-5': { input: 2, output: 10, cacheRead: 0.1 },
  'claude-haiku-5-5': {
    input: 0.1,
    output: 0.5,
    cacheRead: 0.01,
    longContext: { input: 0.5, output: 2.5, cacheRead: 0.05 },
  },
  'claude-opus-5': { input: 5, output: 25, cacheRead: 0.5 },
  'claude-opus-4-8': { input: 5, output: 25, cacheRead: 0.5 },
  'claude-sonnet-5': { input: 2, output: 10, cacheRead: 0.2 },
  'claude-haiku-4-5': { input: 1, output: 5, cacheRead: 0.1 },
};

// ponytail: module-level accumulator; fine for a single-run CLI process
const totals = {
  inputTokens: 0,
  outputTokens: 0,
  cacheReadTokens: 0,
  cacheWriteTokens: 0,
  costUsd: 0,
  costKnown: true,
  calls: 0,
};

/**
 * Records token usage from an API response and accumulates estimated cost.
 */
export function recordUsage(model: string, usage: Anthropic.Usage): void {
  const input = usage.input_tokens ?? 0;
  const output = usage.output_tokens ?? 0;
  const cacheRead = usage.cache_read_input_tokens ?? 0;
  const cacheWrite = usage.cache_creation_input_tokens ?? 0;

  totals.inputTokens += input;
  totals.outputTokens += output;
  totals.cacheReadTokens += cacheRead;
  totals.cacheWriteTokens += cacheWrite;
  totals.calls += 1;

  const card = PRICING[Object.keys(PRICING).find(id => model.startsWith(id)) ?? ''];
  if (!card) {
    totals.costKnown = false;
    return;
  }
  const pricing =
    card.longContext && input + cacheRead + cacheWrite > LONG_CONTEXT_THRESHOLD
      ? card.longContext
      : card;
  totals.costUsd +=
    (input * pricing.input +
      output * pricing.output +
      cacheRead * pricing.cacheRead +
      cacheWrite * pricing.input * 1.25) /
    1_000_000;
}

/**
 * One-line usage summary printed at the end of a scan.
 */
export function getCostSummary(): string {
  if (totals.calls === 0) return '';
  const tokens = `${totals.inputTokens.toLocaleString()} in / ${totals.outputTokens.toLocaleString()} out`;
  const cache =
    totals.cacheReadTokens > 0 ? `, ${totals.cacheReadTokens.toLocaleString()} cached` : '';
  const cost = totals.costKnown ? `$${totals.costUsd.toFixed(4)}` : 'unknown (unrecognized model)';
  return `AI usage: ${totals.calls} calls, ${tokens}${cache} tokens — estimated cost ${cost}`;
}

/** Raw usage totals, written to JSON results for the eval harness. */
export function getUsage(): Readonly<typeof totals> {
  return { ...totals };
}

/** Test hook. */
export function resetUsage(): void {
  totals.inputTokens = 0;
  totals.outputTokens = 0;
  totals.cacheReadTokens = 0;
  totals.cacheWriteTokens = 0;
  totals.costUsd = 0;
  totals.costKnown = true;
  totals.calls = 0;
}
