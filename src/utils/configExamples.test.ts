import fg from 'fast-glob';
import fs from 'fs';
import path from 'path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { loadConfig } from './config.js';

// Every JSON config example in the docs and examples must pass the strict schema.
// loadConfig prints the errors and falls back to defaults when it does not.
const root = path.resolve(__dirname, '../..');
const examples = fg
  .sync(['docs/**/*.json', 'examples/config-examples/**/*.json', 'examples/with-react/*.json'], {
    cwd: root,
    ignore: ['**/node_modules/**', '**/package*.json', '**/tsconfig*.json'],
    followSymbolicLinks: false,
  })
  .sort();

afterEach(() => vi.restoreAllMocks());

describe('config examples', () => {
  it('finds the JSON examples', () => {
    expect(examples).toEqual([
      'examples/config-examples/config.json',
      'examples/with-react/perflens.config.json',
    ]);
  });

  it.each(examples)('%s passes the config schema', async file => {
    const error = vi.spyOn(console, 'error').mockImplementation(() => {});
    const raw = JSON.parse(fs.readFileSync(path.join(root, file), 'utf-8'));
    const config = await loadConfig(path.join(root, file));
    expect(error).not.toHaveBeenCalled();
    expect(config.output).toMatchObject(raw.output);
  });
});
