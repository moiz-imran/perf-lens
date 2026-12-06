/**
 * Runs Lighthouse alone (no AI, no cost) with PerfLens's default emulation and
 * throttling, and prints the score, core metrics and failing audits.
 *
 *   npx tsx eval/lighthouse.ts [url] [--json out.json]
 */
import fs from 'fs';
import lighthouse from 'lighthouse';
import * as chromeLauncher from 'chrome-launcher';
import { lighthouseFlags } from '../src/utils/lighthouse.js';
import { DEFAULT_CONFIG } from '../src/utils/config.js';

const args = process.argv.slice(2);
const jsonAt = args.indexOf('--json');
const jsonOut = jsonAt >= 0 ? args[jsonAt + 1] : undefined;
const url =
  args.find((a, i) => !a.startsWith('--') && (jsonAt < 0 || i !== jsonAt + 1)) ??
  'http://localhost:4173';

const chrome = await chromeLauncher.launch({ chromeFlags: ['--headless'] });
try {
  const result = await lighthouse(url, {
    ...lighthouseFlags(DEFAULT_CONFIG.lighthouse),
    port: chrome.port,
  });
  if (!result) throw new Error('Lighthouse returned no result');
  const { lhr } = result;
  if (jsonOut) fs.writeFileSync(jsonOut, JSON.stringify(lhr, null, 2));

  console.log(`Performance score: ${Math.round((lhr.categories.performance.score ?? 0) * 100)}`);
  for (const id of [
    'first-contentful-paint',
    'largest-contentful-paint',
    'total-blocking-time',
    'cumulative-layout-shift',
    'speed-index',
  ]) {
    console.log(`  ${id}: ${lhr.audits[id].displayValue}`);
  }
  console.log('\nFailing audits (score < 0.9):');
  for (const audit of Object.values(lhr.audits)) {
    const failing =
      audit.score !== null &&
      audit.score < 0.9 &&
      ['binary', 'numeric', 'metricSavings'].includes(audit.scoreDisplayMode);
    if (failing)
      console.log(`  ${audit.id} (${audit.score}): ${audit.displayValue ?? audit.title}`);
  }
} finally {
  await chrome.kill();
}
