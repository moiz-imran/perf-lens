import fs from 'fs';
import os from 'os';
import path from 'path';
import { afterEach, describe, expect, it } from 'vitest';
import { DEFAULT_CONFIG, loadConfig, modelSchema } from './config.js';

const dirs: string[] = [];
function writeConfig(config: object, perflensignore?: string): string {
  const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'perflens-config-'));
  dirs.push(dir);
  const file = path.join(dir, '.perflensrc.json');
  fs.writeFileSync(file, JSON.stringify(config));
  if (perflensignore) fs.writeFileSync(path.join(dir, '.perflensignore'), perflensignore);
  return file;
}

afterEach(() => {
  for (const dir of dirs.splice(0)) fs.rmSync(dir, { recursive: true, force: true });
});

describe('loadConfig ignore list', () => {
  it('adds analysis.ignore and .perflensignore entries to the defaults', async () => {
    const config = await loadConfig(
      writeConfig({ analysis: { ignore: ['**/generated/**'] } }, '# comment\n**/legacy/**\n')
    );
    const defaults = DEFAULT_CONFIG.analysis!.ignore!;
    expect(config.analysis!.ignore).toEqual([...defaults, '**/generated/**', '**/legacy/**']);
    expect(config.analysis!.ignore).toContain('**/node_modules/**');
  });

  it('rejects a string ignore value instead of splitting it into characters', async () => {
    for (const ignoreFile of [undefined, '**/legacy/**\n']) {
      const config = await loadConfig(
        writeConfig({ analysis: { ignore: '**/generated/**', maxFiles: 5 } }, ignoreFile)
      );
      expect(config).toEqual(DEFAULT_CONFIG);
    }
  });

  it('keeps the defaults when the config sets no ignore list', async () => {
    const config = await loadConfig(writeConfig({ analysis: { maxFiles: 5 } }));
    expect(config.analysis!.ignore).toEqual(DEFAULT_CONFIG.analysis!.ignore);
  });
});

describe('modelSchema', () => {
  it('accepts a model ID and rejects an empty one', () => {
    expect(modelSchema.parse('claude-haiku-5-5')).toBe('claude-haiku-5-5');
    expect(modelSchema.safeParse('').success).toBe(false);
  });
});
