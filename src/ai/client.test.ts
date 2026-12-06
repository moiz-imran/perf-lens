import { describe, expect, it } from 'vitest';
import { thinkingFor } from './client.js';

describe('thinkingFor', () => {
  it.each([
    'claude-opus-5-5',
    'claude-sonnet-5-5',
    'claude-haiku-5-5',
    'claude-opus-5',
    'claude-sonnet-5',
    'claude-opus-4-8',
    'claude-sonnet-4-6',
    'claude-fable-5-2',
  ])('sends adaptive thinking for %s', model => {
    expect(thinkingFor(model)).toEqual({ thinking: { type: 'adaptive' } });
  });

  it.each(['claude-haiku-4-5', 'claude-opus-4-5', 'claude-3-5-haiku-20241022'])(
    'sends no thinking field for %s',
    model => {
      expect(thinkingFor(model)).toBeUndefined();
    }
  );
});
