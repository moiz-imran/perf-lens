import { describe, it, expect } from 'vitest';
import type { Result } from 'lighthouse';
import { evidenceFor, metricThresholds, summarizeLighthouse } from './reportEvidence.js';
import type { Finding } from '../ai/schema.js';

const lhr = {
  finalDisplayedUrl: 'http://localhost:4173/',
  requestedUrl: 'http://localhost:4173/',
  fetchTime: '2026-07-03T00:00:00.000Z',
  lighthouseVersion: '13.4.0',
  configSettings: {
    formFactor: 'mobile',
    throttlingMethod: 'simulate',
    screenEmulation: { width: 412, height: 823 },
    throttling: { cpuSlowdownMultiplier: 4, rttMs: 150, throughputKbps: 1638.4 },
  },
  categories: { performance: { score: 0.444 } },
  audits: {
    'largest-contentful-paint': {
      id: 'largest-contentful-paint',
      title: 'Largest Contentful Paint',
      displayValue: '6.1 s',
      numericValue: 6100,
      score: 0.1,
      scoreDisplayMode: 'numeric',
    },
    'unused-javascript': {
      id: 'unused-javascript',
      title: 'Reduce unused JavaScript',
      score: 0.5,
      scoreDisplayMode: 'metricSavings',
      metricSavings: { LCP: 300, FCP: 0 },
      details: {
        items: [
          {
            url: 'http://localhost:4173/assets/index-abc.js',
            wastedBytes: 70_000,
            subItems: {
              items: [{ source: 'node_modules/lodash/lodash.js', sourceWastedBytes: 69_000 }],
            },
          },
        ],
      },
    },
    'bootup-time': {
      id: 'bootup-time',
      title: 'Reduce JavaScript execution time',
      score: 0.4,
      scoreDisplayMode: 'metricSavings',
      details: { items: [{ url: 'Unattributable' }] },
    },
    'uses-http2': {
      id: 'uses-http2',
      title: 'Passing audit',
      score: 1,
      scoreDisplayMode: 'metricSavings',
    },
  },
} as unknown as Result;

const finding = (text: string): Finding => ({
  file: 'src/App.tsx',
  startLine: 1,
  endLine: 1,
  severity: 'warning',
  title: 'Imports',
  description: text,
  impact: '',
  solution: '',
});

describe('summarizeLighthouse', () => {
  const s = summarizeLighthouse(lhr);

  it('keeps the run data, score and metrics', () => {
    expect(s.url).toBe('http://localhost:4173/');
    expect(s.score).toBe(44);
    expect(s.device).toMatchObject({ formFactor: 'mobile', width: 412, cpuSlowdown: 4 });
    expect(s.metrics.map(m => m.id)).toEqual(['largest-contentful-paint']);
  });

  it('keeps failing audits only, with non-zero savings and resource names', () => {
    expect(s.audits.map(a => a.id)).toEqual(['unused-javascript', 'bootup-time']);
    const unused = s.audits[0];
    expect(unused.metricSavings).toEqual({ LCP: 300 });
    expect(unused.resources).toEqual([
      { name: 'index-abc.js', wastedBytes: 70_000 },
      { name: 'lodash', wastedBytes: 69_000 },
    ]);
  });

  it('skips row labels that are not URLs', () => {
    expect(s.audits[1].resources).toEqual([]);
  });

  it('returns a null score when Lighthouse gave none', () => {
    const none = { ...lhr, categories: { performance: { score: null } } } as unknown as Result;
    expect(summarizeLighthouse(none).score).toBeNull();
  });
});

describe('evidenceFor', () => {
  const s = summarizeLighthouse(lhr);

  it('links a package only through a quoted module specifier', () => {
    expect(evidenceFor(finding("import _ from 'lodash';"), s)).toHaveLength(1);
    expect(evidenceFor(finding("import x from 'lodash/debounce';"), s)).toHaveLength(1);
    expect(evidenceFor(finding('Lodash is big.'), s)).toEqual([]);
  });

  it('links a file name only as a whole word', () => {
    expect(evidenceFor(finding('see index-abc.js'), s)[0].matched).toEqual(['index-abc.js']);
    expect(evidenceFor(finding('see xindex-abc.jsx'), s)).toEqual([]);
    expect(evidenceFor(finding('see index-abc.js.map'), s)).toEqual([]);
    expect(evidenceFor(finding('Split index-abc.js.'), s)).toHaveLength(1);
    expect(evidenceFor(finding('(index-abc.js)'), s)).toHaveLength(1);
  });

  it('marks savings as shared when the finding names a smaller resource', () => {
    const [e] = evidenceFor(finding("import _ from 'lodash';"), s);
    expect(e.shared).toBe(true);
    expect(e.largest).toBe(false);
    expect(e.wastedBytes).toBe(69_000);
    expect(e.wastedBy).toBe('lodash');
    expect(evidenceFor(finding('index-abc.js'), s)[0].largest).toBe(true);
  });

  it('returns nothing without a summary', () => {
    expect(evidenceFor(finding("'lodash'"))).toEqual([]);
  });
});

describe('metricThresholds', () => {
  it('returns the mobile and desktop limits', () => {
    expect(metricThresholds('largest-contentful-paint', 'mobile')).toEqual([2500, 4000]);
    expect(metricThresholds('largest-contentful-paint', 'desktop')).toEqual([1200, 2400]);
    expect(metricThresholds('unknown', 'mobile')).toBeNull();
  });
});
