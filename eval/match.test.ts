import { describe, expect, it } from 'vitest';
import { resultsTable, scoreRun, type Expected, type ScanFinding } from './match.js';

const expected: Expected = {
  fixture: 'examples/slow-app',
  problems: [
    { id: 'hero', file: 'src/App.tsx', lineStart: 20, lineEnd: 29, description: '' },
    {
      id: 'long-task',
      file: 'src/main.tsx',
      lineStart: 7,
      lineEnd: 7,
      alsoAt: [{ file: 'src/search.ts', lineStart: 8, lineEnd: 19 }],
      description: '',
    },
  ],
  decoys: [{ id: 'decoy', file: 'src/config.ts', lineStart: 8, lineEnd: 8, description: '' }],
};

const finding = (file: string, startLine: number, endLine: number): ScanFinding => ({
  file,
  startLine,
  endLine,
  title: `${file}:${startLine}`,
});

const score = (...findings: ScanFinding[]) => scoreRun({ findings }, expected);

describe('scoreRun', () => {
  it('counts an exact location match as found', () => {
    const s = score(finding('src/App.tsx', 20, 29));
    expect(s.found).toEqual(['hero']);
    expect(s.missed).toEqual(['long-task']);
    expect(s.unmatched).toEqual([]);
  });

  it('counts a partial line overlap, including an alsoAt location', () => {
    const s = score(finding('./src/App.tsx', 28, 40), finding('src/search.ts', 1, 8));
    expect(s.found).toEqual(['hero', 'long-task']);
    expect(s.missed).toEqual([]);
  });

  it('does not match a finding in the wrong file or outside the range', () => {
    const s = score(finding('src/Nav.tsx', 20, 29), finding('src/App.tsx', 1, 19));
    expect(s.found).toEqual([]);
    expect(s.unmatched).toHaveLength(2);
  });

  it('strips the fixture prefix that a batch scan from the repo root adds', () => {
    const s = score(finding('examples/slow-app/src/App.tsx', 20, 29));
    expect(s.found).toEqual(['hero']);
    expect(s.unmatched).toEqual([]);
  });

  it('credits one wide finding to only the problem it overlaps most', () => {
    const wide: Expected = {
      problems: [
        { id: 'import', file: 'src/App.tsx', lineStart: 2, lineEnd: 2, description: '' },
        { id: 'promo', file: 'src/App.tsx', lineStart: 11, lineEnd: 20, description: '' },
        { id: 'hero', file: 'src/App.tsx', lineStart: 22, lineEnd: 29, description: '' },
      ],
      decoys: [],
    };
    expect(scoreRun({ findings: [finding('src/App.tsx', 1, 41)] }, wide).found).toEqual(['promo']);
    // Equal overlap goes to the problem listed first.
    expect(scoreRun({ findings: [finding('src/App.tsx', 20, 22)] }, wide).found).toEqual(['promo']);
  });

  it('counts every finding on a decoy', () => {
    const s = score(finding('src/config.ts', 8, 8), finding('src/config.ts', 1, 9));
    expect(s.decoyHits).toEqual(['decoy', 'decoy']);
  });

  it('reports decoy hits separately from unmatched findings', () => {
    const s = score(finding('src/config.ts', 5, 8));
    expect(s.decoyHits).toEqual(['decoy']);
    expect(s.unmatched).toEqual([]);
    expect(s.found).toEqual([]);
  });

  it('counts several findings on one problem once and tallies the duplicates', () => {
    const s = score(
      finding('src/App.tsx', 20, 22),
      finding('src/App.tsx', 25, 29),
      finding('src/main.tsx', 7, 7)
    );
    expect(s.found).toEqual(['hero', 'long-task']);
    expect(s.duplicates).toBe(1);
    expect(s.totalFindings).toBe(3);
  });
});

describe('resultsTable', () => {
  it('renders one row per run with cost and tokens', () => {
    const s = scoreRun(
      {
        mode: 'scan',
        model: 'claude-haiku-5-5',
        usage: { inputTokens: 12000, outputTokens: 3000, costUsd: 0.0027, costKnown: true },
        findings: [finding('src/App.tsx', 20, 29)],
      },
      expected
    );
    const table = resultsTable([s], expected.problems.length);
    expect(table.split('\n')).toHaveLength(3);
    expect(table).toContain(
      '| scan | claude-haiku-5-5 | 1/2 | long-task | 0 | 0 | 0 | 1 | 12,000 / 3,000 | $0.0027 |'
    );
  });
});
