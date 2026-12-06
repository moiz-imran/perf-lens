import { describe, expect, it, vi } from 'vitest';

describe('library entry', () => {
  it('exports loadConfig without running the CLI', async () => {
    const exit = vi.spyOn(process, 'exit').mockImplementation(() => {
      throw new Error('process.exit called');
    });
    const log = vi.spyOn(console, 'log');
    const lib = await import('./index.js');
    expect(Object.keys(lib)).toEqual(['loadConfig']);
    expect(typeof lib.loadConfig).toBe('function');
    expect(exit).not.toHaveBeenCalled();
    expect(log).not.toHaveBeenCalled();
    vi.restoreAllMocks();
  });
});
