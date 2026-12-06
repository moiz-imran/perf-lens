/**
 * Pure matching logic for the PerfLens eval: compares the findings of one scan
 * (a `--format json` report) with the planted problems in a fixture's expected.json.
 */

export interface Location {
  file: string;
  lineStart: number;
  lineEnd: number;
}

export interface Problem extends Location {
  id: string;
  description: string;
  audits?: string[];
  /** Other places where a finding counts as hitting this same problem. */
  alsoAt?: Location[];
}

export interface Expected {
  /** Fixture path from the repo root. Stripped from finding paths that start with it. */
  fixture?: string;
  problems: Problem[];
  decoys: Problem[];
}

/** The subset of a PerfLens finding the matcher needs. */
export interface ScanFinding {
  file: string;
  startLine: number;
  endLine: number;
  title: string;
}

export interface ScanResult {
  mode?: string;
  model?: string;
  usage?: { inputTokens: number; outputTokens: number; costUsd: number; costKnown: boolean };
  findings: ScanFinding[];
}

export interface RunScore {
  mode: string;
  model: string;
  found: string[];
  missed: string[];
  /** Decoy id per finding that hit a decoy, so repeats count every finding. */
  decoyHits: string[];
  /** Findings that hit a problem another finding already hit. */
  duplicates: number;
  unmatched: ScanFinding[];
  totalFindings: number;
  inputTokens?: number;
  outputTokens?: number;
  costUsd?: number;
}

const normalize = (file: string) => file.replace(/\\/g, '/').replace(/^\.\//, '');

/** Lines of `finding` inside `target` (best location), or 0 when it misses. */
function overlap(finding: ScanFinding, target: Problem, prefix: string): number {
  let file = normalize(finding.file);
  // A batch scan run from the repo root reports paths like examples/slow-app/src/App.tsx.
  if (prefix && file.startsWith(prefix)) file = file.slice(prefix.length);
  return Math.max(
    0,
    ...[target, ...(target.alsoAt ?? [])]
      .filter(loc => normalize(loc.file) === file)
      .map(
        loc =>
          Math.min(finding.endLine, loc.lineEnd) - Math.max(finding.startLine, loc.lineStart) + 1
      )
  );
}

/** The target with the largest overlap (ties go to the first listed), if any. */
function bestHit(finding: ScanFinding, targets: Problem[], prefix: string): Problem | undefined {
  let best: Problem | undefined;
  let bestLines = 0;
  for (const target of targets) {
    const lines = overlap(finding, target, prefix);
    if (lines > bestLines) [best, bestLines] = [target, lines];
  }
  return best;
}

export function scoreRun(result: ScanResult, expected: Expected): RunScore {
  const prefix = expected.fixture ? `${normalize(expected.fixture).replace(/\/$/, '')}/` : '';
  const found = new Set<string>();
  const decoyHits: string[] = [];
  const unmatched: ScanFinding[] = [];
  let duplicates = 0;

  // Each finding counts for at most one problem, so one wide finding cannot score several.
  for (const finding of result.findings) {
    const problem = bestHit(finding, expected.problems, prefix);
    if (problem) {
      if (found.has(problem.id)) duplicates++;
      found.add(problem.id);
      continue;
    }
    const decoy = bestHit(finding, expected.decoys, prefix);
    if (decoy) decoyHits.push(decoy.id);
    else unmatched.push(finding);
  }

  const usage = result.usage;
  return {
    mode: result.mode ?? 'unknown',
    model: result.model ?? 'unknown',
    found: expected.problems.filter(p => found.has(p.id)).map(p => p.id),
    missed: expected.problems.filter(p => !found.has(p.id)).map(p => p.id),
    decoyHits,
    duplicates,
    unmatched,
    totalFindings: result.findings.length,
    inputTokens: usage?.inputTokens,
    outputTokens: usage?.outputTokens,
    costUsd: usage?.costKnown ? usage.costUsd : undefined,
  };
}

export function resultsTable(scores: RunScore[], problemCount: number): string {
  const rows = scores.map(s =>
    [
      s.mode,
      s.model,
      `${s.found.length}/${problemCount}`,
      s.missed.join(', ') || '-',
      s.decoyHits.length,
      s.unmatched.length,
      s.duplicates,
      s.totalFindings,
      s.inputTokens === undefined
        ? '-'
        : `${s.inputTokens.toLocaleString('en-US')} / ${(s.outputTokens ?? 0).toLocaleString('en-US')}`,
      s.costUsd === undefined ? '-' : `$${s.costUsd.toFixed(4)}`,
    ].join(' | ')
  );
  return [
    '| Mode | Model | Found | Missed | Decoy hits | Unmatched | Duplicates | Findings | Tokens in / out | Cost |',
    '| --- | --- | --- | --- | --- | --- | --- | --- | --- | --- |',
    ...rows.map(r => `| ${r} |`),
  ].join('\n');
}
