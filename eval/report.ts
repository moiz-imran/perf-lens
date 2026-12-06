/**
 * Scores one or more PerfLens JSON results against a fixture's expected.json
 * and prints a Markdown table plus per-run details. No API calls.
 *
 *   npx tsx eval/report.ts <expected.json> <result.json> [result.json ...]
 */
import fs from 'fs';
import { resultsTable, scoreRun, type Expected, type ScanResult } from './match.js';

const [expectedPath, ...resultPaths] = process.argv.slice(2);
if (!expectedPath || resultPaths.length === 0) {
  console.error('Usage: npx tsx eval/report.ts <expected.json> <result.json> [result.json ...]');
  process.exit(1);
}

const readJson = <T>(p: string): T => JSON.parse(fs.readFileSync(p, 'utf-8')) as T;
const expected = readJson<Expected>(expectedPath);
const scores = resultPaths.map(p => scoreRun(readJson<ScanResult>(p), expected));

console.log(resultsTable(scores, expected.problems.length));
for (const [i, s] of scores.entries()) {
  console.log(`\n### ${s.mode} / ${s.model} (${resultPaths[i]})`);
  console.log(`- Found: ${s.found.join(', ') || 'none'}`);
  console.log(`- Missed: ${s.missed.join(', ') || 'none'}`);
  console.log(`- Decoy hits: ${[...new Set(s.decoyHits)].join(', ') || 'none'}`);
  console.log(`- Unmatched findings: ${s.unmatched.length}`);
  for (const f of s.unmatched) console.log(`  - ${f.file}:${f.startLine}-${f.endLine} ${f.title}`);
}
